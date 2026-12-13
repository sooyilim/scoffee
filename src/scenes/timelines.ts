import { gsap } from 'gsap';
import { getFlavour, type FlavourId } from '../config/flavours';
import { BELL, CLIPS, DOOR, DOORWAY_CABINET, PANORAMA } from '../config/scenes';
import { TIMINGS } from '../config/timings';
import { ringBell } from '../lib/bell';
import type { ExperienceEvent, ExperienceState } from '../machine/types';
import { playClips, type Disposable } from './clipPlayback';
import { IDENTITY, centreOf, centreOn, scaleAbout, zoomTowards, type CameraTransform, type StageLayout } from './layout';
import type { PanoramaHandle } from './PanoramaScene';
import type { SconeHandle } from './SconeViewer';
import { nearestYaw, turnDuration } from './panoramaCamera';
import { clipWalkView, scrubWalk, type WalkInput, type WalkView } from './walkScrub';

/**
 * One timeline per state. Each starts from wherever the layers are (so a
 * timeline cut short by Skip intro or Back hands over without a jump), ends on
 * the state's resting pose, and sends the state's completion event. The stage
 * kills the timeline whenever the state changes, so a stale completion event is
 * never sent. Every duration comes from TIMINGS.
 *
 * The walk-in follows the visitor's scroll through the generated clips when
 * they exist; otherwise the stills stand in, and with reduced motion the cabinet
 * simply fades in. The walk-in is the one state that ends when the visitor
 * says: its timeline runs until they scroll to the cabinet or back out to the
 * street. The café overview is a 360° view: the
 * cabinet still folds back into the curved cabinet in the photo, as if the
 * camera rose from the shelf, and the camera turns within it; on the way back
 * the cabinet unfolds into the still. Where that view cannot show, the doorway
 * view stands in, reached by clip B played backwards.
 */

const CAMERA_EASE = 'power2.inOut';
/** The still fallback's walk-in, as shares of TIMINGS.walkIn: the push into the door, then the doorway view fading in. */
const DOOR_PUSH_SHARE = 0.45;
const DOORWAY_FADE_SHARE = 0.12;
/** The last share of the walk-in, during which the cabinet still fades in. */
const CABINET_FADE_SHARE = 0.2;
/** The exterior pushes into the door this far, and the doorway view towards the cabinet this far. */
const DOOR_PUSH_SCALE = 2.6;
const DOORWAY_PUSH_SCALE = 2.2;
/** A collapsed or not-yet-revealed stand-in photo. */
const COLLAPSED_SCALE = 0.85;
/** How far the card rises as it enters, in px. */
const CARD_RISE = 24;
/** The product layer's scrim fades in over this share of the reveal. */
const SCRIM_SHARE = 0.4;
/** The camera starts to pull back from the cabinet once the cabinet has folded back this far into the photo: by then no corner of it can swing behind the camera. */
const PULL_BACK_SHARE = 0.85;

const MAX_BLUR = TIMINGS.zoomBlurLevels[TIMINGS.zoomBlurLevels.length - 1];

/** For states that rest until the visitor acts. */
const NOTHING_RUNNING: Disposable = { kill: () => undefined };

export interface StageElements {
    exterior: HTMLElement;
    /** The view through the open door: the walk-in turns from it to the cabinet, and it stands in for the café overview when the 360° view cannot show. */
    doorway: HTMLElement;
    /** The café overview's 360° view. */
    panorama: HTMLElement;
    /** The layer holding the walk-in clips. */
    walk: HTMLElement;
    /** Clip A, the door; clip B, from the doorway to the cabinet; and clip B backwards. Null when not delivered. */
    doorClip: HTMLVideoElement | null;
    toCabinetClip: HTMLVideoElement | null;
    toOverviewClip: HTMLVideoElement | null;
    /** The cabinet layer, which the zoom moves. */
    cabinet: HTMLElement;
    /** The cabinet still, which blurs during the zoom. */
    cabinetStill: HTMLElement;
    /** A sharp copy of the cabinet still, masked to the chosen scone. */
    cabinetFocus: HTMLElement;
    product: HTMLElement;
    photo: HTMLElement;
    card: HTMLElement;
    hotspot: (flavour: FlavourId) => HTMLElement | null;
}

export interface TimelineContext {
    state: ExperienceState;
    /** The state before this one, or null on the first render. */
    previous: ExperienceState | null;
    reducedMotion: boolean;
    layout: StageLayout;
    /** The layout as it is now, for the walk-in, which lasts as long as the visitor takes. */
    currentLayout: () => StageLayout;
    /** Where the visitor has scrolled the walk-in to. The stage writes it. */
    walk: WalkInput;
    /** The scone the cabinet is zoomed towards, if any. */
    zoomedTo: FlavourId | null;
    /** The 360° view's camera; null only before its scene has mounted. */
    panorama: PanoramaHandle | null;
    /** The open flavour's 3D scone, which the reveal splits into its layers; null while a photo stands in. */
    scone: SconeHandle | null;
    dispatch: (event: ExperienceEvent) => boolean;
    /** Called as the reveal ends, before REVEAL_FINISHED: focus moves to the card. */
    onRevealed: () => void;
}

/** Each state's completion event. States without one wait for the visitor or for assets. */
const COMPLETION: Partial<Record<ExperienceState['name'], ExperienceEvent>> = {
    entering: { type: 'ENTRANCE_FINISHED' },
    toOverview: { type: 'MOVE_FINISHED' },
    toCabinet: { type: 'MOVE_FINISHED' },
    zooming: { type: 'ZOOM_FINISHED' },
    revealing: { type: 'REVEAL_FINISHED' },
    switching: { type: 'SWAP_FINISHED' },
    returning: { type: 'RETURN_FINISHED' },
};

export function buildTimeline(elements: StageElements, context: TimelineContext): Disposable {
    const completion = COMPLETION[context.state.name];
    const finish = (): void => {
        if (completion) {
            context.dispatch(completion);
        }
    };
    // Made only where it is used: a timeline left empty would still complete, and send the event too early.
    const timeline = (): gsap.core.Timeline => gsap.timeline({ onComplete: finish });

    if (context.previous === null) {
        applyRestingPose(elements, context);

        return NOTHING_RUNNING;
    }

    switch (context.state.name) {
        case 'exterior':
            return showOnly(timeline(), elements, elements.exterior, fade(context));
        case 'entering':
            return walkIn(elements, context, finish);
        case 'cabinet':
            return showOnly(timeline(), elements, elements.cabinet, fade(context));
        case 'toOverview':
            return moveToOverview(elements, context, finish);
        case 'overview':
        case 'loading':
            return NOTHING_RUNNING;
        case 'toCabinet':
            return moveToCabinet(elements, context, finish);
        case 'zooming':
            return zoom(timeline(), elements, context, context.state.flavour);
        case 'revealing':
            return reveal(timeline(), elements, context, context.state.flavour);
        case 'product':
            gsap.set(elements.product, { autoAlpha: 1 });
            gsap.set([elements.photo, elements.card], { opacity: 1, x: 0, y: 0, scale: 1 });
            context.scone?.setSplit(1);

            return NOTHING_RUNNING;
        case 'switching':
            return collapse(timeline(), elements, context);
        case 'returning':
            return returnToCabinet(timeline(), elements, context);
    }
}

/**
 * Puts every layer where the current state rests, at once: on the first render,
 * and when the viewport changes while nothing is moving.
 */
export function applyRestingPose(elements: StageElements, context: TimelineContext): void {
    const { state } = context;
    const layers = layersOf(elements);

    gsap.set(layers, { transformOrigin: '0 0', ...IDENTITY });
    gsap.set(layers, { autoAlpha: 0 });
    gsap.set(elements.cabinetStill, { filter: 'blur(0px)' });
    gsap.set(elements.cabinetFocus, { autoAlpha: 0 });
    // No state rests partway between the photo's cabinet and the still.
    context.panorama?.setMorph(null);

    switch (state.name) {
        case 'exterior':
        case 'entering':
            gsap.set(elements.exterior, { autoAlpha: 1 });
            break;
        case 'toOverview':
        case 'overview':
            gsap.set(overviewLayer(elements, context), { autoAlpha: 1 });
            break;
        case 'cabinet':
        case 'toCabinet':
        case 'returning':
            gsap.set(elements.cabinet, { autoAlpha: 1 });
            break;
        default: {
            // A flavour: the cabinet, blurred behind it and zoomed towards the chosen scone if there was a zoom.
            const showsProduct = state.name !== 'loading' && state.name !== 'zooming';

            gsap.set(elements.cabinet, { autoAlpha: 1, ...cameraFor(context, context.zoomedTo) });
            gsap.set(elements.cabinetStill, { filter: `blur(${blurFor(context, context.zoomedTo)}px)` });
            gsap.set(elements.product, { autoAlpha: showsProduct ? 1 : 0 });
            gsap.set([elements.photo, elements.card], { opacity: showsProduct ? 1 : 0, x: 0, y: 0, scale: 1 });
            context.scone?.setSplit(showsProduct ? 1 : 0);
        }
    }
}

/** Crossfades to one layer and resets the rest once they are out of sight. */
function showOnly(timeline: gsap.core.Timeline, elements: StageElements, layer: HTMLElement, duration: number): gsap.core.Timeline {
    const others = layersOf(elements).filter((element) => element !== layer);

    // Visible straight away while its opacity rises, so focus can move into it as the fade begins.
    gsap.set(layer, { visibility: 'inherit' });

    return timeline
        .to(layer, { opacity: 1, ...IDENTITY, duration }, 0)
        .to(elements.cabinetStill, { filter: 'blur(0px)', duration }, 0)
        .to(elements.cabinetFocus, { autoAlpha: 0, duration }, 0)
        .to(others, { autoAlpha: 0, duration }, 0)
        .set(others, { ...IDENTITY });
}

/**
 * The door to the cabinet in one take, following the visitor's scroll: clip A
 * (the door, with the bell) runs straight into clip B (the turn to the cabinet),
 * and the cabinet still takes over from clip B's last frame. Scrolled all the
 * way back, it is the street again. After a click on the door it plays by
 * itself, until the visitor scrolls. Stills stand in without the clips or when a
 * clip fails; with reduced motion the cabinet fades in.
 */
function walkIn(elements: StageElements, context: TimelineContext, finish: () => void): Disposable {
    if (context.reducedMotion) {
        return stillWalkIn(gsap.timeline({ onComplete: finish }), elements, context);
    }

    const clips = CLIPS.walkIn;
    const bell = BELL;
    const { doorClip, toCabinetClip } = elements;
    const layout = context.currentLayout;
    const stills = (): WalkView => stillWalkView(elements, context);
    const view =
        clips && doorClip && toCabinetClip
            ? clipWalkView({
                  steps: [
                      {
                          video: doorClip,
                          // On a narrow screen the crop drifts from the door to the doorway view's focus as the camera walks in.
                          from: () => layout().exterior,
                          to: () => layout().doorway,
                          cue: bell ? { at: clips.bellAt, run: () => ringBell(bell.strikeAt) } : undefined,
                      },
                      { video: toCabinetClip, from: () => layout().doorway, to: () => layout().cabinet },
                  ],
                  layer: elements.walk,
                  landing: elements.cabinet,
                  covered: [elements.exterior],
              })
            : stills();

    return scrubWalk({
        input: context.walk,
        rampFrom: clips?.doorRampFrom ?? 1,
        view,
        fallback: stills,
        onArrive: finish,
        onLeave: () => context.dispatch({ type: 'WALKED_OUT' }),
    });
}

/** The still walk-in, scrolled like the clips. It can take over mid-walk from a clip that failed. */
function stillWalkView(elements: StageElements, context: TimelineContext): WalkView {
    const timeline = stillWalkIn(gsap.timeline({ paused: true }), elements, context);

    return {
        isReady: () => true,
        hasFailed: () => false,
        duration: () => TIMINGS.walkIn,
        show: (progress) => void timeline.progress(progress),
        arrive(onArrived): void {
            timeline.progress(1);
            onArrived();
        },
        leave(): void {
            timeline.progress(0);
            gsap.set(elements.exterior, { autoAlpha: 1, ...IDENTITY });
            gsap.set([elements.walk, elements.doorway, elements.cabinet], { autoAlpha: 0 });
        },
        kill: () => void timeline.kill(),
    };
}

/**
 * The walk-in as stills: the camera pushes into the door, the doorway view fades
 * in, the camera turns towards the cabinet and pushes in, and the front-facing
 * cabinet fades in as it arrives.
 */
function stillWalkIn(timeline: gsap.core.Timeline, elements: StageElements, context: TimelineContext): gsap.core.Timeline {
    timeline.set(elements.walk, { autoAlpha: 0 }).set(elements.cabinet, { autoAlpha: 0, ...IDENTITY }).set(elements.cabinetStill, { filter: 'blur(0px)' });

    if (context.reducedMotion) {
        return timeline
            .to(elements.cabinet, { autoAlpha: 1, duration: fade(context) }, 0)
            .set([elements.exterior, elements.doorway], { autoAlpha: 0, ...IDENTITY });
    }

    const { layout } = context;
    const walk = TIMINGS.walkIn;
    const push = walk * DOOR_PUSH_SHARE;
    const doorwayFade = walk * DOORWAY_FADE_SHARE;
    const turn = walk - push;
    const cabinetFade = walk * CABINET_FADE_SHARE;
    const door = centreOf(layout.exterior, DOOR);
    const cabinet = centreOf(layout.doorway, DOORWAY_CABINET);

    // The storefront comes back if a clip that failed had covered it.
    return timeline
        .set(elements.doorway, { autoAlpha: 0, ...IDENTITY })
        .set(elements.exterior, { autoAlpha: 1 })
        .to(elements.exterior, { ...scaleAbout(door, DOOR_PUSH_SCALE), duration: push, ease: 'power2.in' }, 0)
        .to(elements.doorway, { autoAlpha: 1, duration: doorwayFade }, push - doorwayFade)
        .to(elements.doorway, { ...centreOn(cabinet, DOORWAY_PUSH_SCALE, layout.viewport), duration: turn, ease: CAMERA_EASE }, push)
        .set(elements.exterior, { autoAlpha: 0, ...IDENTITY }, push)
        .to(elements.cabinet, { autoAlpha: 1, duration: cabinetFade, ease: 'power1.inOut' }, walk - cabinetFade)
        .set(elements.doorway, { autoAlpha: 0, ...IDENTITY });
}

/**
 * From the cabinet to the café overview. Once the 360° view has loaded (waiting
 * for it if need be), the cabinet still folds back into the cabinet in the
 * photo, and the camera pulls back and turns to the café. Without it, the
 * doorway view stands in.
 */
function moveToOverview(elements: StageElements, context: TimelineContext, finish: () => void): Disposable {
    const { panorama } = context;

    if (!panorama) {
        return moveToDoorway(elements, context, finish);
    }

    return afterSettled(panorama, (ready) => (ready ? revealPanorama(elements, context, panorama, finish) : moveToDoorway(elements, context, finish)));
}

/**
 * The 360° view opens on the cabinet still itself, laid flat where the still
 * lies, and folds it back into the same cabinet in the photo while the rest of
 * the café fades in round it; then the camera pulls back and turns to the café.
 */
function revealPanorama(elements: StageElements, context: TimelineContext, panorama: PanoramaHandle, finish: () => void): Disposable {
    const timeline = gsap.timeline({ onComplete: finish });
    const others = layersOf(elements).filter((layer) => layer !== elements.panorama);

    if (context.reducedMotion) {
        panorama.setMorph(null);
        panorama.setView(PANORAMA.arrivalView);

        return timeline.fromTo(elements.panorama, { autoAlpha: 0 }, { autoAlpha: 1, duration: fade(context) }, 0).set(others, { autoAlpha: 0, ...IDENTITY });
    }

    const camera = { ...PANORAMA.cabinetView };
    const morph = { progress: 1 };
    const pullBack = TIMINGS.panoramaMorph * PULL_BACK_SHARE;

    panorama.setView(camera);
    panorama.setMorph(morph.progress);

    // The cabinet still stays underneath until the photo covers it, so the screen never dims halfway.
    return timeline
        .fromTo(elements.panorama, { autoAlpha: 0 }, { autoAlpha: 1, duration: TIMINGS.panoramaFade, ease: 'none' }, 0)
        .to(morph, { progress: 0, duration: TIMINGS.panoramaMorph, ease: CAMERA_EASE, onUpdate: () => panorama.setMorph(morph.progress) }, 0)
        .call(() => panorama.setMorph(null), undefined, TIMINGS.panoramaMorph)
        .set(others, { autoAlpha: 0, ...IDENTITY }, TIMINGS.panoramaMorph)
        .to(camera, { ...PANORAMA.arrivalView, duration: TIMINGS.panoramaReveal, ease: CAMERA_EASE, onUpdate: () => panorama.setView(camera) }, pullBack);
}

/** The doorway view standing in for the overview: clip B played backwards, when it exists; otherwise a crossfade. */
function moveToDoorway(elements: StageElements, context: TimelineContext, finish: () => void): Disposable {
    const clip = CLIPS.toOverview;
    const crossfade = (): Disposable => showOnly(gsap.timeline({ onComplete: finish }), elements, elements.doorway, context.reducedMotion ? fade(context) : TIMINGS.overviewMove);

    if (!clip || !elements.toOverviewClip || context.reducedMotion) {
        return crossfade();
    }

    gsap.set(elements.doorway, { autoAlpha: 0, ...IDENTITY });

    return playClips({
        steps: [{ video: elements.toOverviewClip, clip, from: context.layout.cabinet, to: context.layout.doorway }],
        layer: elements.walk,
        landing: elements.doorway,
        covered: [elements.cabinet],
        onDone: finish,
        onFail: crossfade,
    });
}

/**
 * From the café overview back to the cabinet. In the 360° view, the camera
 * turns back to the cabinet and the cabinet unfolds into the cabinet still.
 * From the doorway view: clip B, when it exists; otherwise a crossfade.
 */
function moveToCabinet(elements: StageElements, context: TimelineContext, finish: () => void): Disposable {
    const { panorama } = context;

    if (panorama?.status() === 'ready' && Number(gsap.getProperty(elements.panorama, 'opacity')) > 0) {
        return returnFromPanorama(elements, context, panorama, finish);
    }

    const clip = CLIPS.walkIn?.toCabinet;
    const crossfade = (): Disposable => showOnly(gsap.timeline({ onComplete: finish }), elements, elements.cabinet, context.reducedMotion ? fade(context) : TIMINGS.overviewMove);

    if (!clip || !elements.toCabinetClip || context.reducedMotion) {
        return crossfade();
    }

    gsap.set(elements.cabinet, { autoAlpha: 0, ...IDENTITY });
    gsap.set(elements.cabinetStill, { filter: 'blur(0px)' });

    return playClips({
        steps: [{ video: elements.toCabinetClip, clip, from: context.layout.doorway, to: context.layout.cabinet }],
        layer: elements.walk,
        landing: elements.cabinet,
        covered: [elements.doorway],
        onDone: finish,
        onFail: crossfade,
    });
}

/**
 * The camera turns back to the cabinet in the 360° view, the short way round,
 * and the cabinet unfolds into the cabinet still waiting underneath, as if the
 * camera dropped to the height of the shelf. A move into the café cut short
 * unfolds again from where it had got to.
 */
function returnFromPanorama(elements: StageElements, context: TimelineContext, panorama: PanoramaHandle, finish: () => void): Disposable {
    const timeline = gsap.timeline({ onComplete: finish });
    const others = layersOf(elements).filter((layer) => layer !== elements.panorama && layer !== elements.cabinet);

    gsap.set(others, { autoAlpha: 0, ...IDENTITY });
    gsap.set(elements.cabinet, { autoAlpha: 1, ...IDENTITY });
    gsap.set(elements.cabinetStill, { filter: 'blur(0px)' });
    gsap.set(elements.cabinetFocus, { autoAlpha: 0 });

    if (context.reducedMotion) {
        panorama.setMorph(null);

        return timeline.to(elements.panorama, { autoAlpha: 0, duration: fade(context) }, 0);
    }

    const camera = { ...panorama.view() };
    const target = { ...PANORAMA.cabinetView, yaw: nearestYaw(camera.yaw, PANORAMA.cabinetView.yaw) };
    const morph = { progress: panorama.morph() };
    const turn = morph.progress > 0 ? 0 : turnDuration(camera, target);
    const unfold = TIMINGS.panoramaMorph * (1 - morph.progress);

    // Both views show the same picture as the cabinet lands flat, so the 360° view can fade out then.
    return timeline
        .to(camera, { ...target, duration: turn, ease: CAMERA_EASE, onUpdate: () => panorama.setView(camera) }, 0)
        .to(morph, { progress: 1, duration: unfold, ease: CAMERA_EASE, onUpdate: () => panorama.setMorph(morph.progress) }, turn)
        .to(elements.panorama, { autoAlpha: 0, duration: TIMINGS.panoramaFade, ease: 'none' }, turn + Math.max(unfold - TIMINGS.panoramaFade, 0))
        .call(() => panorama.setMorph(null));
}

/** Waits for the 360° view to load or fail, then runs whichever move fits. Killed before then, it runs neither. */
function afterSettled(panorama: PanoramaHandle, run: (ready: boolean) => Disposable): Disposable {
    let running: Disposable | null = null;
    let killed = false;

    void panorama.settled().then((ready) => {
        if (!killed) {
            running = run(ready);
        }
    });

    return {
        kill(): void {
            killed = true;
            running?.kill();
        },
    };
}

/** The camera pushes towards the chosen scone while the rest of the cabinet blurs; the scone stays sharp. */
function zoom(timeline: gsap.core.Timeline, elements: StageElements, context: TimelineContext, flavour: FlavourId): gsap.core.Timeline {
    const duration = context.reducedMotion ? fade(context) : TIMINGS.zoom;

    return timeline
        .set(elements.cabinetFocus, { autoAlpha: context.reducedMotion ? 0 : 1 })
        .to(elements.cabinet, { autoAlpha: 1, ...cameraFor(context, flavour), duration, ease: CAMERA_EASE }, 0)
        .to(elements.cabinetStill, { filter: `blur(${blurFor(context, flavour)}px)`, duration, ease: CAMERA_EASE }, 0);
}

/**
 * The scone grows out of the one on the shelf, and the card follows. A 3D
 * scone then splits into its layers as it settles; a stand-in photo just
 * grows. After a switch, or on a deep link, there is no scone to grow from, so
 * it opens where it stands. With reduced motion everything crossfades, and the
 * 3D scone arrives already apart.
 */
function reveal(timeline: gsap.core.Timeline, elements: StageElements, context: TimelineContext, flavour: FlavourId): gsap.core.Timeline {
    const afterSwitch = context.previous?.name === 'switching';
    const reduced = context.reducedMotion;
    const grow = reduced ? fade(context) : afterSwitch ? TIMINGS.switchExplode : TIMINGS.explode;
    const cardDuration = reduced ? fade(context) : afterSwitch ? TIMINGS.cardSwap : TIMINGS.cardIn;
    const cardDelay = reduced ? 0 : TIMINGS.cardDelay;

    gsap.set(elements.photo, { x: 0, y: 0, scale: 1 });

    const photoRect = elements.photo.getBoundingClientRect();
    const shelfScone = !reduced && !afterSwitch && context.zoomedTo === flavour ? elements.hotspot(flavour) : null;
    const from = shelfScone ? growFrom(shelfScone.getBoundingClientRect(), photoRect) : { x: 0, y: 0, scale: reduced ? 1 : COLLAPSED_SCALE };

    timeline
        .to(elements.product, { autoAlpha: 1, duration: grow * SCRIM_SHARE }, 0)
        .to(elements.cabinetFocus, { autoAlpha: 0, duration: grow * SCRIM_SHARE }, 0)
        .fromTo(elements.photo, { opacity: 0, ...from }, { opacity: 1, ...IDENTITY, duration: grow, ease: 'power3.out' }, 0)
        .fromTo(elements.card, { opacity: 0, y: reduced ? 0 : CARD_RISE }, { opacity: 1, y: 0, duration: cardDuration, ease: 'power2.out' }, cardDelay);

    if (reduced) {
        splitScone(timeline, context, 1, 0, 0);
    } else {
        splitScone(timeline, context, 1, afterSwitch ? TIMINGS.switchExplode : TIMINGS.explode, afterSwitch ? 0 : TIMINGS.explodeDelay);
    }

    return timeline.call(context.onRevealed);
}

/** Switching: the scone (its layers closing up, if it is 3D) and the card fold away before the next flavour opens. */
function collapse(timeline: gsap.core.Timeline, elements: StageElements, context: TimelineContext): gsap.core.Timeline {
    const reduced = context.reducedMotion;

    timeline
        .to(elements.photo, { opacity: 0, scale: reduced ? 1 : COLLAPSED_SCALE, duration: reduced ? fade(context) : TIMINGS.switchCollapse, ease: 'power2.in' }, 0)
        .to(elements.card, { opacity: 0, y: reduced ? 0 : -CARD_RISE / 2, duration: reduced ? fade(context) : TIMINGS.cardSwap, ease: 'power2.in' }, 0);

    if (!reduced) {
        splitScone(timeline, context, 0, TIMINGS.switchCollapse, 0);
    }

    return timeline;
}

/**
 * Moves the 3D scone's layers from the other end to `to` (1 apart, 0 together)
 * over the duration, starting at the position; a duration of 0 puts them there
 * at once. Does nothing while a photo stands in.
 */
function splitScone(timeline: gsap.core.Timeline, context: TimelineContext, to: number, duration: number, position: number): void {
    const scone = context.scone;

    if (!scone) {
        return;
    }

    if (duration === 0) {
        timeline.call(() => scone.setSplit(to), undefined, position);

        return;
    }

    const split = { progress: 1 - to };

    scone.setSplit(split.progress);
    // Linear in time: the scone staggers and eases each layer itself.
    timeline.to(split, { progress: to, duration, ease: 'none', onUpdate: () => scone.setSplit(split.progress) }, position);
}

/**
 * Back to the cabinet: the product fades, the camera pulls out and the cabinet
 * sharpens. After a deep link there is no zoom to reverse, so this is a crossfade.
 */
function returnToCabinet(timeline: gsap.core.Timeline, elements: StageElements, context: TimelineContext): gsap.core.Timeline {
    const duration = context.reducedMotion ? fade(context) : TIMINGS.returnToCabinet;

    return timeline
        .to(elements.product, { autoAlpha: 0, duration: duration * SCRIM_SHARE }, 0)
        .to(elements.cabinet, { autoAlpha: 1, ...IDENTITY, duration, ease: CAMERA_EASE }, 0)
        .to(elements.cabinetStill, { filter: 'blur(0px)', duration, ease: CAMERA_EASE }, 0)
        .to(elements.cabinetFocus, { autoAlpha: 0, duration }, 0);
}

/** Where the cabinet layer rests while a flavour is open: zoomed towards its scone, or still with reduced motion. */
function cameraFor(context: TimelineContext, flavour: FlavourId | null): CameraTransform {
    return flavour && !context.reducedMotion ? zoomTowards(context.layout, getFlavour(flavour).hotspot) : IDENTITY;
}

/** The cabinet's blur behind a flavour, in the still's own pixels, so it reads as MAX_BLUR on screen after the zoom. */
function blurFor(context: TimelineContext, flavour: FlavourId | null): number {
    return context.reducedMotion ? 0 : MAX_BLUR / cameraFor(context, flavour).scale;
}

/** The transform that puts the photo over the scone on the shelf. */
function growFrom(source: DOMRect, target: DOMRect): CameraTransform {
    return {
        x: source.left + source.width / 2 - (target.left + target.width / 2),
        y: source.top + source.height / 2 - (target.top + target.height / 2),
        scale: source.width / target.width,
    };
}

/** Every scene layer, bottom to top. */
function layersOf(elements: StageElements): HTMLElement[] {
    return [elements.exterior, elements.doorway, elements.cabinet, elements.panorama, elements.walk, elements.product];
}

/** The 360° view once it is ready; otherwise the doorway view stands in. */
function overviewLayer(elements: StageElements, context: TimelineContext): HTMLElement {
    return context.panorama?.status() === 'ready' ? elements.panorama : elements.doorway;
}

/** The short crossfade for Skip intro, Restart and every move under reduced motion. */
function fade(context: TimelineContext): number {
    return context.previous === null ? 0 : TIMINGS.reducedMotionFade;
}
