import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { FLAVOURS, FLAVOUR_IDS, getFlavour, type FlavourId, type StillBox } from '../config/flavours';
import { BELL, CLIPS, STILLS } from '../config/scenes';
import { TIMINGS } from '../config/timings';
import { prepareBell, unlockAudio } from '../lib/bell';
import { flavourOf, isIntro, renderModeFor } from '../machine/experience';
import type { ExperienceState } from '../machine/types';
import type { ExperienceControls } from '../machine/useExperience';
import { FlavourSwitcher } from '../ui/FlavourSwitcher';
import { CabinetHotspots } from './CabinetHotspots';
import { ExteriorScene } from './ExteriorScene';
import { rectStyle, stageLayout } from './layout';
import { PanoramaScene, type PanoramaHandle, type PanoramaStatus } from './PanoramaScene';
import { ProductScene } from './ProductScene';
import type { SconeHandle } from './SconeViewer';
import { sourceFor } from './clipPlayback';
import { applyRestingPose, buildTimeline, type StageElements, type TimelineContext } from './timelines';
import { useViewport } from './useViewport';
import { ARROW_STEP, PAGE_STEP, createWalkInput, movedTarget, scrollShare, wheelPixels } from './walkScrub';

/** States that rest until the visitor acts: a resize re-poses them at once. Moving states finish on their own; the walk-in follows a resize itself. */
const RESTING_STATES: ReadonlySet<ExperienceState['name']> = new Set(['exterior', 'cabinet', 'overview', 'loading', 'product']);

/** Keys that scroll the walk-in, and how far, as a share of the way: down walks in, up walks back. */
const WALK_KEYS: Partial<Record<string, number>> = { ArrowDown: ARROW_STEP, ArrowUp: -ARROW_STEP, PageDown: PAGE_STEP, PageUp: -PAGE_STEP };

export interface StageProps {
    controls: ExperienceControls;
    /** The 360° view's loading, for the loader and the placeholder stamp. */
    onPanoramaStatus: (status: PanoramaStatus) => void;
}

/**
 * The scenes, stacked as full-viewport layers: the storefront, the doorway
 * view, the front-facing cabinet, the café overview's 360° view, the walk-in
 * clips and the product. Each still sits in a box the size of its rendered
 * rect, so hotspots are positioned in percentages of the still. The stage
 * renders from the state and runs one timeline per state.
 */
export function Stage({ controls, onPanoramaStatus }: StageProps) {
    const { snapshot, dispatch, requestBack, intent, reducedMotion } = controls;
    const { state } = snapshot;
    const viewport = useViewport();
    const layout = useMemo(() => stageLayout(viewport), [viewport]);
    const previous = usePreviousState(state);
    const [doorCueVisible, setDoorCueVisible] = useState(false);
    const [cuedFlavour, setCuedFlavour] = useState<FlavourId | null>(null);
    const [preloadsPanorama, setPreloadsPanorama] = useState(false);

    const exteriorRef = useRef<HTMLDivElement>(null);
    const doorwayRef = useRef<HTMLDivElement>(null);
    const cabinetRef = useRef<HTMLDivElement>(null);
    const panoramaRef = useRef<HTMLDivElement>(null);
    const panoramaHandle = useRef<PanoramaHandle>(null);
    const walkRef = useRef<HTMLDivElement>(null);
    const doorClipRef = useRef<HTMLVideoElement>(null);
    const toCabinetClipRef = useRef<HTMLVideoElement>(null);
    const toOverviewClipRef = useRef<HTMLVideoElement>(null);
    const cabinetStillRef = useRef<HTMLImageElement>(null);
    const cabinetFocusRef = useRef<HTMLImageElement>(null);
    const productRef = useRef<HTMLDivElement>(null);
    const photoRef = useRef<HTMLElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const sconeHandle = useRef<SconeHandle>(null);
    const doorRef = useRef<HTMLButtonElement>(null);
    const hotspots = useRef(new Map<FlavourId, HTMLButtonElement>());
    const zoomedTo = useRef<FlavourId | null>(null);
    /** The scone clicked in the 360° view, which pulses first and takes focus once the move back reaches the cabinet. */
    const pickedInOverview = useRef<FlavourId | null>(null);
    const latest = useRef({ state, layout, reducedMotion, dispatch });
    /** Where the visitor has scrolled the walk-in to: written by the gestures below, read by the walk-in every frame. */
    const walkInput = useRef(createWalkInput());

    const isCabinet = state.name === 'cabinet';
    const shownFlavour = state.name === 'switching' ? state.from : flavourOf(state);
    const maskFlavour = flavourOf(state);

    function collectElements(): StageElements | null {
        const exterior = exteriorRef.current;
        const doorway = doorwayRef.current;
        const cabinet = cabinetRef.current;
        const panorama = panoramaRef.current;
        const walk = walkRef.current;
        const cabinetStill = cabinetStillRef.current;
        const cabinetFocus = cabinetFocusRef.current;
        const product = productRef.current;
        const photo = photoRef.current;
        const card = cardRef.current;

        if (!exterior || !doorway || !cabinet || !panorama || !walk || !cabinetStill || !cabinetFocus || !product || !photo || !card) {
            return null;
        }

        return {
            exterior,
            doorway,
            panorama,
            cabinet,
            walk,
            doorClip: doorClipRef.current,
            toCabinetClip: toCabinetClipRef.current,
            toOverviewClip: toOverviewClipRef.current,
            cabinetStill,
            cabinetFocus,
            product,
            photo,
            card,
            hotspot: (flavour) => hotspots.current.get(flavour) ?? null,
        };
    }

    function contextFor(current: ExperienceState, before: ExperienceState | null): TimelineContext {
        return {
            state: current,
            previous: before,
            reducedMotion: latest.current.reducedMotion,
            layout: latest.current.layout,
            currentLayout: () => latest.current.layout,
            walk: walkInput.current,
            zoomedTo: zoomedTo.current,
            panorama: panoramaHandle.current,
            scone: sconeHandle.current,
            dispatch: latest.current.dispatch,
            onRevealed: () => headingRef.current?.focus({ preventScroll: true }),
        };
    }

    // Runs first, so the effects below read this render's values.
    useLayoutEffect(() => {
        latest.current = { state, layout, reducedMotion, dispatch };
    });

    // One timeline per state, killed when the state changes so its completion event can never arrive late.
    useLayoutEffect(() => {
        const elements = collectElements();

        if (!elements) {
            return;
        }

        const timeline = buildTimeline(elements, contextFor(state, previous));

        zoomedTo.current = zoomAfter(state, zoomedTo.current);

        return () => {
            timeline.kill();
        };
    }, [state]);

    useLayoutEffect(() => {
        const elements = collectElements();

        if (elements && RESTING_STATES.has(latest.current.state.name)) {
            applyRestingPose(elements, contextFor(latest.current.state, null));
        }
    }, [layout]);

    // On the street and on the way in, scrolling walks in: the wheel, a swipe up, or the arrow keys. Scrolling back walks out again.
    const walksByScroll = state.name === 'exterior' || state.name === 'entering';

    useEffect(() => {
        if (!walksByScroll) {
            return;
        }

        let touchY: number | null = null;

        function onWheel(event: WheelEvent): void {
            // A pinch on a trackpad arrives as a wheel with Ctrl held.
            if (!event.ctrlKey) {
                moveWalk(scrollShare(wheelPixels(event.deltaY, event.deltaMode, window.innerHeight), window.innerHeight));
            }
        }

        function onTouchStart(event: TouchEvent): void {
            touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
        }

        function onTouchMove(event: TouchEvent): void {
            if (touchY === null || event.touches.length !== 1) {
                return;
            }

            const y = event.touches[0].clientY;

            // A swipe up walks in, as it scrolls a page down.
            moveWalk(scrollShare(touchY - y, window.innerHeight));
            touchY = y;
        }

        function onTouchEnd(): void {
            touchY = null;
            unlockAudio();
        }

        function onKeyDown(event: KeyboardEvent): void {
            const share = WALK_KEYS[event.key];

            if (share === undefined || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
                return;
            }

            event.preventDefault();
            unlockAudio();
            moveWalk(share);
        }

        window.addEventListener('wheel', onWheel, { passive: true });
        window.addEventListener('touchstart', onTouchStart, { passive: true });
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd);
        // A press anywhere lets the bell ring, as the wheel cannot.
        window.addEventListener('pointerdown', unlockAudio);
        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('wheel', onWheel);
            window.removeEventListener('touchstart', onTouchStart);
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [walksByScroll]);

    // Decode the bell ahead of the click, so it can ring on cue.
    useEffect(() => {
        if (BELL) {
            prepareBell(BELL.src);
        }
    }, []);

    // The door starts to pulse once the storefront has rested a moment.
    useEffect(() => {
        if (state.name !== 'exterior') {
            setDoorCueVisible(false);

            return;
        }

        const timer = window.setTimeout(() => setDoorCueVisible(true), TIMINGS.doorCueDelay * 1000);

        return () => window.clearTimeout(timer);
    }, [state.name]);

    // At the cabinet, one random scone pulses at a time, never the same one twice in a row; first the one clicked in the 360° view, if any. With reduced motion it glows and stays put.
    useEffect(() => {
        if (state.name !== 'cabinet') {
            setCuedFlavour(null);

            return;
        }

        setCuedFlavour((current) => pickedInOverview.current ?? pickOtherFlavour(current));

        if (reducedMotion) {
            return;
        }

        const timer = window.setInterval(() => setCuedFlavour((current) => pickOtherFlavour(current)), TIMINGS.sconeCueInterval * 1000);

        return () => window.clearInterval(timer);
    }, [state.name, reducedMotion]);

    // The 360° view loads in the background once the visitor has settled at the cabinet, so it is ready before they ask for it.
    useEffect(() => {
        if (state.name !== 'cabinet' || preloadsPanorama) {
            return;
        }

        const timer = window.setTimeout(() => setPreloadsPanorama(true), TIMINGS.panoramaPreloadDelay * 1000);

        return () => window.clearTimeout(timer);
    }, [state.name, preloadsPanorama]);

    // Focus follows the visitor: back to the scone they came from or clicked in the 360° view, or to the first scone or the door when focus was lost on the way.
    // Runs after the cue above, which also reads the scone clicked in the 360° view, so it is let go here.
    useEffect(() => {
        const focusWasLost = document.activeElement === null || document.activeElement === document.body;

        if (state.name === 'cabinet') {
            const picked = pickedInOverview.current;

            pickedInOverview.current = null;

            const target = state.focusFlavour ?? picked ?? (focusWasLost && previous && (isIntro(previous) || previous.name === 'toCabinet') ? FLAVOUR_IDS[0] : null);

            if (target) {
                hotspots.current.get(target)?.focus({ preventScroll: true });
            }
        } else if (state.name === 'exterior' && previous && focusWasLost) {
            doorRef.current?.focus({ preventScroll: true });
        }
    }, [state]);

    function openDoor(): void {
        // Inside the click, so the bell may ring later in the clip.
        unlockAudio();
        // The walk plays itself from the door, until the visitor scrolls.
        walkInput.current.target = 0;
        walkInput.current.autoplay = true;
        dispatch({ type: 'DOOR_OPENED' });
    }

    /** Scrolls the walk-in by a share of the way; a negative share walks back. On the street, only scrolling forwards starts it. */
    function moveWalk(share: number): void {
        const walk = walkInput.current;
        const current = latest.current.state.name;

        // Scrolling inside an open panel (Find us) is the panel's own.
        if (share === 0 || document.querySelector('dialog[open]')) {
            return;
        }

        if (current === 'exterior' && share > 0) {
            walk.autoplay = false;
            walk.target = movedTarget(0, share);
            latest.current.dispatch({ type: 'DOOR_OPENED' });
        } else if (current === 'entering') {
            walk.autoplay = false;
            walk.target = movedTarget(walk.target, share);
        }
    }

    function select(flavour: FlavourId): void {
        dispatch({ type: 'SELECT', flavour });
    }

    /** A click on the cabinet in the 360° view goes back to it, as the on-screen Back does. */
    function pickInOverview(flavour: FlavourId | null): void {
        pickedInOverview.current = flavour;
        requestBack();
    }

    function registerHotspot(flavour: FlavourId, element: HTMLButtonElement | null): void {
        if (element) {
            hotspots.current.set(flavour, element);
        } else {
            hotspots.current.delete(flavour);
        }
    }

    return (
        <div className="stage" style={{ '--beacon-pulse': `${TIMINGS.beaconPulse}s` } as CSSProperties}>
            <ExteriorScene
                rect={layout.exterior}
                active={state.name === 'exterior'}
                cueVisible={doorCueVisible}
                reducedMotion={reducedMotion}
                onOpenDoor={openDoor}
                layerRef={exteriorRef}
                doorRef={doorRef}
            />

            <div ref={doorwayRef} className="scene scene--doorway" inert>
                <div className="still-box" style={rectStyle(layout.doorway)}>
                    <img className="still-box__image" src={STILLS.doorway.src} width={STILLS.doorway.width} height={STILLS.doorway.height} alt={STILLS.doorway.alt} />
                </div>
            </div>

            <div ref={cabinetRef} className="scene scene--cabinet" inert={!isCabinet}>
                {layout.cabinetFit === 'contain' && <img className="scene__backdrop" src={STILLS.cabinet.src} alt="" aria-hidden="true" />}
                <div className="still-box" style={rectStyle(layout.cabinet)}>
                    <img ref={cabinetStillRef} className="still-box__image" src={STILLS.cabinet.src} width={STILLS.cabinet.width} height={STILLS.cabinet.height} alt={STILLS.cabinet.alt} />
                    <img
                        ref={cabinetFocusRef}
                        className="still-box__image cabinet-focus"
                        src={STILLS.cabinet.src}
                        alt=""
                        aria-hidden="true"
                        style={maskFlavour ? focusMask(getFlavour(maskFlavour).hotspot) : undefined}
                    />
                    <CabinetHotspots flavours={FLAVOURS} disabled={!isCabinet} cued={cuedFlavour} onSelect={select} onIntent={intent} registerHotspot={registerHotspot} />
                </div>
            </div>

            <PanoramaScene
                viewport={viewport}
                cabinetRect={layout.cabinet}
                preload={preloadsPanorama}
                interactive={state.name === 'overview'}
                reducedMotion={reducedMotion}
                onStatus={onPanoramaStatus}
                onCabinetPick={pickInOverview}
                layerRef={panoramaRef}
                handleRef={panoramaHandle}
            />

            {/* The camera-move clips. The timelines place each video over the still it starts from, and move it to the one it ends on. */}
            <div ref={walkRef} className="scene scene--walk" aria-hidden="true">
                {CLIPS.walkIn && (
                    <>
                        <video ref={doorClipRef} className="walk-clip" src={sourceFor(CLIPS.walkIn.door)} muted playsInline preload="auto" disablePictureInPicture />
                        <video ref={toCabinetClipRef} className="walk-clip" src={sourceFor(CLIPS.walkIn.toCabinet)} muted playsInline preload="auto" disablePictureInPicture />
                    </>
                )}
                {CLIPS.toOverview && (
                    <video ref={toOverviewClipRef} className="walk-clip" src={sourceFor(CLIPS.toOverview)} muted playsInline preload="metadata" disablePictureInPicture />
                )}
            </div>

            {layout.shelfTop !== null && (
                <div className="cabinet-shelf" style={{ top: layout.shelfTop }} hidden={!isCabinet}>
                    <FlavourSwitcher flavours={FLAVOURS} current={null} variant="shelf" disabled={!isCabinet} onChoose={select} onIntent={intent} />
                </div>
            )}

            <ProductScene
                flavour={shownFlavour ? getFlavour(shownFlavour) : null}
                renderMode={shownFlavour ? renderModeFor(snapshot, shownFlavour) : 'static'}
                active={shownFlavour !== null && state.name !== 'returning'}
                canSwitch={state.name === 'product'}
                onSwitch={(flavour) => dispatch({ type: 'SWITCH', flavour })}
                onIntent={intent}
                layerRef={productRef}
                photoRef={photoRef}
                cardRef={cardRef}
                headingRef={headingRef}
                sconeRef={sconeHandle}
            />
        </div>
    );
}

/** The state before the current one. Kept across re-renders that do not change the state. */
function usePreviousState(state: ExperienceState): ExperienceState | null {
    const memory = useRef<{ current: ExperienceState; previous: ExperienceState | null }>({ current: state, previous: null });

    if (memory.current.current !== state) {
        memory.current = { current: state, previous: memory.current.current };
    }

    return memory.current.previous;
}

/** A random scone other than the one pulsing now. */
function pickOtherFlavour(current: FlavourId | null): FlavourId {
    const others = FLAVOUR_IDS.filter((flavour) => flavour !== current);

    return others[Math.floor(Math.random() * others.length)];
}

/** Which scone the cabinet is zoomed towards once this state's timeline has run. */
function zoomAfter(state: ExperienceState, zoomed: FlavourId | null): FlavourId | null {
    switch (state.name) {
        case 'zooming':
            return state.flavour;
        case 'exterior':
        case 'cabinet':
        case 'returning':
            return null;
        default:
            return zoomed;
    }
}

/** Keeps the chosen scone sharp: a soft-edged ellipse a little larger than its hotspot. */
function focusMask(box: StillBox): CSSProperties {
    const gradient = `radial-gradient(ellipse ${box.width * 60}% ${box.height * 60}% at ${(box.x + box.width / 2) * 100}% ${(box.y + box.height / 2) * 100}%, #000 70%, transparent 100%)`;

    return { WebkitMaskImage: gradient, maskImage: gradient };
}
