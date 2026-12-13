import { gsap } from 'gsap';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import type { FlavourId } from '../config/flavours';
import { PANORAMA, STILLS, type PanoramaView } from '../config/scenes';
import { TIMINGS } from '../config/timings';
import { canRender3d, isCoarsePointer } from '../lib/capabilities';
import type { Rect, Size } from '../lib/coverRect';
import type { PanoramaRenderer } from '../three/panorama.js';
import { morphLook, morphMesh, pickAt } from './cabinetMorph';
import type { Disposable } from './clipPlayback';
import { clampView, degreesPerPixel, directionAt, dragView, glide, pointerSpeed, verticalFov, type PointerSample } from './panoramaCamera';

/** Sharper than this only costs fill rate on dense phone screens: the photo has no more detail to show. */
const MAX_PIXEL_RATIO = 2;
/** How much the wheel zooms per pixel it scrolls: one 100 px notch is about 14%. */
const WHEEL_ZOOM_RATE = 0.0015;
/** A wheel that scrolls by lines moves this many pixels per line. */
const WHEEL_LINE = 16;
/** One press of an arrow key turns or tilts the view this far, and + or - zooms by this much. */
const KEY_TURN = 15;
const KEY_TILT = 10;
const KEY_ZOOM = 1.25;
/** A glide stops below this speed, in degrees per second. */
const GLIDE_STOP_SPEED = 2;
/** Pointer positions are kept this long, in ms, for measuring a flick; pointerSpeed() looks at the last 100 ms of them. */
const SAMPLE_MEMORY_MS = 250;
/** A press that moves less than this, in CSS pixels, before it lets go is a click, not a drag. */
const CLICK_SLOP = 6;

const KEY_MOVES: Partial<Record<string, { yaw: number; pitch: number; zoom: number }>> = {
    ArrowLeft: { yaw: -KEY_TURN, pitch: 0, zoom: 1 },
    ArrowRight: { yaw: KEY_TURN, pitch: 0, zoom: 1 },
    ArrowUp: { yaw: 0, pitch: KEY_TILT, zoom: 1 },
    ArrowDown: { yaw: 0, pitch: -KEY_TILT, zoom: 1 },
    '+': { yaw: 0, pitch: 0, zoom: KEY_ZOOM },
    '=': { yaw: 0, pitch: 0, zoom: KEY_ZOOM },
    '-': { yaw: 0, pitch: 0, zoom: 1 / KEY_ZOOM },
    _: { yaw: 0, pitch: 0, zoom: 1 / KEY_ZOOM },
};

/** Waiting to be asked, loading, ready to show, or failed (no WebGL 2, or the photo did not arrive), when the doorway view stands in. */
export type PanoramaStatus = 'idle' | 'loading' | 'ready' | 'failed';

/** What the timelines need from the 360° view to move its camera. */
export interface PanoramaHandle {
    status: () => PanoramaStatus;
    /** Starts loading if nothing has asked yet. Resolves true once the view can show, or false if it never will. */
    settled: () => Promise<boolean>;
    view: () => PanoramaView;
    /** Points the camera, within the limits, and draws on the next frame. Stops any glide the visitor started. */
    setView: (view: PanoramaView) => void;
    /** How far the cabinet has unfolded into the front-facing still: 0 when it lies in the photo. */
    morph: () => number;
    /**
     * Unfolds the cabinet that far, from 0 (where it lies in the photo) to 1 (flat
     * on the cabinet still's rect, with the rest of the photo gone), and draws on
     * the next frame; null puts it back in the photo. Only for the camera at the
     * cabinet: elsewhere the cabinet is behind it.
     */
    setMorph: (progress: number | null) => void;
}

export interface PanoramaSceneProps {
    viewport: Size;
    /** Where the front-facing cabinet still lies on screen, which the cabinet unfolds onto. */
    cabinetRect: Rect;
    /** Fetches the renderer and the photo ahead of the visit, so the move into the café need not wait for them. */
    preload: boolean;
    /** True in the overview: dragging, a swipe, the arrow keys, the wheel and a pinch look around. */
    interactive: boolean;
    reducedMotion: boolean;
    onStatus: (status: PanoramaStatus) => void;
    /** A click on the cabinet in the photo: on one of the scones, or null for elsewhere on it. */
    onCabinetPick: (flavour: FlavourId | null) => void;
    layerRef: Ref<HTMLDivElement>;
    handleRef: Ref<PanoramaHandle>;
}

/** Where the drag or pinch started: the view, the pointers' centre and, with two pointers, how far apart they were. */
interface Gesture {
    view: PanoramaView;
    x: number;
    y: number;
    spread: number | null;
    perPixel: number;
}

interface Point {
    x: number;
    y: number;
}

/**
 * The café overview: the 360° photo on a canvas that fills the screen. Three.js
 * and the photo are fetched only when the cabinet has been reached, as their
 * own chunk and file. The visitor drags or swipes to look around (a flick
 * glides on), pinches or scrolls to zoom, and uses the arrow keys and + and -
 * when the view has focus; all of it within the limits in PANORAMA. A click on
 * the cabinet in the photo goes back to it. The timelines move the camera in
 * and out, and unfold the cabinet into the cabinet still, through the handle.
 */
export function PanoramaScene({ viewport, cabinetRect, preload, interactive, reducedMotion, onStatus, onCabinetPick, layerRef, handleRef }: PanoramaSceneProps) {
    const viewerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const rendererRef = useRef<PanoramaRenderer | null>(null);
    const statusRef = useRef<PanoramaStatus>('idle');
    const waitingRef = useRef<((ready: boolean) => void)[]>([]);
    const viewRef = useRef<PanoramaView>(PANORAMA.arrivalView);
    const morphRef = useRef<number | null>(null);
    const frameRef = useRef(0);
    const motionRef = useRef<Disposable | null>(null);
    const pointersRef = useRef(new Map<number, Point>());
    const gestureRef = useRef<Gesture | null>(null);
    const samplesRef = useRef<PointerSample[]>([]);
    /** Where a press with one pointer went down, until it moves too far or a second pointer joins it. */
    const clickRef = useRef<Point | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isOverCabinet, setIsOverCabinet] = useState(false);
    const [hasLookedAround, setHasLookedAround] = useState(false);
    const [isRequested, setIsRequested] = useState(false);
    const aspect = viewport.width / viewport.height;
    const latest = useRef({ viewport, cabinetRect, aspect, interactive, reducedMotion, onStatus, onCabinetPick });
    const hint = isCoarsePointer() ? 'Swipe to look around' : 'Drag, or use the arrow keys, to look around';
    const shouldLoad = preload || isRequested;

    // Runs first, so the effects below read this render's values.
    useLayoutEffect(() => {
        latest.current = { viewport, cabinetRect, aspect, interactive, reducedMotion, onStatus, onCabinetPick };
    });

    useImperativeHandle(
        handleRef,
        () => ({
            status: () => statusRef.current,
            settled: () => {
                const status = statusRef.current;

                if (status === 'ready' || status === 'failed') {
                    return Promise.resolve(status === 'ready');
                }

                if (status === 'idle') {
                    setIsRequested(true);
                }

                return new Promise<boolean>((resolve) => waitingRef.current.push(resolve));
            },
            view: () => viewRef.current,
            setView: (view) => {
                stopMotion();
                show(view);
            },
            morph: () => morphRef.current ?? 0,
            setMorph: (progress) => {
                morphRef.current = progress;
                requestDraw();
            },
        }),
        [],
    );

    // Three.js and the photo load together; whichever fails, or a load that outlasts the timeout, leaves the doorway view to stand in.
    useEffect(() => {
        if (!shouldLoad || statusRef.current !== 'idle') {
            return;
        }

        if (!canRender3d()) {
            report('failed');

            return;
        }

        let cancelled = false;
        const timeout = window.setTimeout(() => {
            if (statusRef.current === 'loading') {
                report('failed');
            }
        }, TIMINGS.panoramaLoadTimeout * 1000);

        report('loading');

        // The cabinet still was shown at the cabinet already, so it comes from the cache.
        Promise.all([import('../three/panorama.js'), decodedImage(PANORAMA.src), decodedImage(STILLS.cabinet.src)])
            .then(([{ createPanoramaRenderer }, image, cabinetStill]) => {
                const canvas = canvasRef.current;

                if (cancelled || statusRef.current !== 'loading' || !canvas) {
                    return;
                }

                const renderer = createPanoramaRenderer(canvas);

                if (renderer.maxTextureSize < PANORAMA.width) {
                    renderer.dispose();
                    report('failed');

                    return;
                }

                renderer.setImage(image);
                renderer.setCabinet(cabinetStill, morphMesh());
                rendererRef.current = renderer;
                fitToScreen();
                setIsReady(true);
                report('ready');
            })
            .catch(() => {
                if (!cancelled && statusRef.current === 'loading') {
                    report('failed');
                }
            });

        return () => {
            cancelled = true;
            window.clearTimeout(timeout);

            // React's StrictMode runs this effect twice in development: start the load again instead of waiting on one nobody will finish.
            if (statusRef.current === 'loading') {
                statusRef.current = 'idle';
            }
        };
    }, [shouldLoad]);

    useLayoutEffect(() => {
        fitToScreen();
    }, [viewport, isReady]);

    useEffect(() => {
        if (!interactive) {
            stopMotion();
            pointersRef.current.clear();
            gestureRef.current = null;
            clickRef.current = null;
            setIsDragging(false);
            setIsOverCabinet(false);
        }
    }, [interactive]);

    // The wheel zooms. Listened to directly, because React's wheel listener is passive and could not stop the page zooming on a trackpad pinch.
    useEffect(() => {
        const viewer = viewerRef.current;
        const canvas = canvasRef.current;

        if (!viewer || !canvas) {
            return;
        }

        function onWheel(event: WheelEvent): void {
            if (!latest.current.interactive || !rendererRef.current) {
                return;
            }

            event.preventDefault();

            const pixels = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? latest.current.viewport.height : 1);

            stopMotion();
            show({ ...viewRef.current, zoom: viewRef.current.zoom * Math.exp(-pixels * WHEEL_ZOOM_RATE) });
            setHasLookedAround(true);
        }

        // three.js restores a lost context itself; the view then needs drawing again, after three has finished.
        const redraw = (): void => requestDraw();

        viewer.addEventListener('wheel', onWheel, { passive: false });
        canvas.addEventListener('webglcontextrestored', redraw);

        return () => {
            viewer.removeEventListener('wheel', onWheel);
            canvas.removeEventListener('webglcontextrestored', redraw);
        };
    }, []);

    useEffect(
        () => () => {
            window.cancelAnimationFrame(frameRef.current);
            motionRef.current?.kill();
            rendererRef.current?.dispose();
            rendererRef.current = null;
        },
        [],
    );

    function report(status: PanoramaStatus): void {
        statusRef.current = status;
        latest.current.onStatus(status);

        if (status === 'ready' || status === 'failed') {
            waitingRef.current.splice(0).forEach((resolve) => resolve(status === 'ready'));
        }
    }

    /** Sizes the canvas to the screen and draws at once, because resizing clears it. */
    function fitToScreen(): void {
        const renderer = rendererRef.current;
        const { viewport: size, aspect: shape } = latest.current;

        if (!renderer) {
            return;
        }

        renderer.setSize(size.width, size.height, Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
        viewRef.current = clampView(viewRef.current, shape);
        draw();
    }

    function show(view: PanoramaView): void {
        viewRef.current = clampView(view, latest.current.aspect);
        requestDraw();
    }

    function requestDraw(): void {
        if (frameRef.current === 0) {
            frameRef.current = window.requestAnimationFrame(() => {
                frameRef.current = 0;
                draw();
            });
        }
    }

    function draw(): void {
        const view = viewRef.current;
        const progress = morphRef.current;
        const step = progress === null ? null : { progress, ...morphLook(progress), rect: latest.current.cabinetRect };

        rendererRef.current?.render(view.yaw, view.pitch, verticalFov(latest.current.aspect, view.zoom), step);
    }

    /** The scone under a point of the screen, null for elsewhere on the cabinet, or undefined off the cabinet. */
    function cabinetPickAt(clientX: number, clientY: number): FlavourId | null | undefined {
        const viewer = viewerRef.current;

        if (!viewer) {
            return undefined;
        }

        const box = viewer.getBoundingClientRect();

        return pickAt(directionAt(viewRef.current, latest.current.aspect, { x: (clientX - box.left) / box.width, y: (clientY - box.top) / box.height }));
    }

    function stopMotion(): void {
        motionRef.current?.kill();
        motionRef.current = null;
    }

    /** Starts a drag, or a pinch with two pointers, from the view as it is now. */
    function startGesture(): void {
        const pointers = [...pointersRef.current.values()];
        const centre = centreOf(pointers);

        gestureRef.current = {
            view: viewRef.current,
            x: centre.x,
            y: centre.y,
            spread: pointers.length >= 2 ? spreadOf(pointers) : null,
            perPixel: degreesPerPixel(aspect, viewRef.current.zoom, viewport.height),
        };
        samplesRef.current = [{ time: performance.now(), ...centre }];
    }

    function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
        if (!interactive || !isReady || (event.pointerType === 'mouse' && event.button !== 0)) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        stopMotion();
        pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        clickRef.current = pointersRef.current.size === 1 ? { x: event.clientX, y: event.clientY } : null;
        startGesture();
        setIsDragging(true);
    }

    function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
        const gesture = gestureRef.current;

        // A mouse over the cabinet, not dragging: the cursor says it can be clicked.
        if (!gesture && event.pointerType === 'mouse' && interactive && isReady) {
            setIsOverCabinet(cabinetPickAt(event.clientX, event.clientY) !== undefined);
        }

        if (!gesture || !pointersRef.current.has(event.pointerId)) {
            return;
        }

        pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

        const press = clickRef.current;

        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_SLOP) {
            clickRef.current = null;
        }

        const pointers = [...pointersRef.current.values()];
        const centre = centreOf(pointers);
        const moved = dragView(gesture.view, centre.x - gesture.x, centre.y - gesture.y, gesture.perPixel);
        const zoom = gesture.spread ? gesture.view.zoom * (spreadOf(pointers) / gesture.spread) : gesture.view.zoom;
        const now = performance.now();

        show({ ...moved, zoom });
        samplesRef.current = [...samplesRef.current.filter((sample) => now - sample.time < SAMPLE_MEMORY_MS), { time: now, ...centre }];
        setHasLookedAround(true);
    }

    function onPointerEnd(event: PointerEvent<HTMLDivElement>): void {
        if (!pointersRef.current.delete(event.pointerId)) {
            return;
        }

        // A pinch that loses a finger carries on as a drag with the one that is left.
        if (pointersRef.current.size > 0) {
            startGesture();

            return;
        }

        const gesture = gestureRef.current;
        const isClick = clickRef.current !== null && event.type === 'pointerup';

        gestureRef.current = null;
        clickRef.current = null;
        setIsDragging(false);

        if (isClick) {
            const pick = cabinetPickAt(event.clientX, event.clientY);

            if (pick !== undefined) {
                latest.current.onCabinetPick(pick);
            }

            return;
        }

        if (gesture && !reducedMotion) {
            const speed = pointerSpeed(samplesRef.current, performance.now());

            startGlide(-speed.x * gesture.perPixel, speed.y * gesture.perPixel);
        }
    }

    /** After a flick the view keeps turning, slowing to a stop. */
    function startGlide(yawSpeed: number, pitchSpeed: number): void {
        if (Math.hypot(yawSpeed, pitchSpeed) < GLIDE_STOP_SPEED) {
            return;
        }

        let speeds = { yaw: yawSpeed, pitch: pitchSpeed };
        let last = performance.now();
        let frame = 0;

        const step = (now: number): void => {
            const seconds = Math.max(now - last, 0) / 1000;
            const yaw = glide(speeds.yaw, seconds);
            const pitch = glide(speeds.pitch, seconds);

            last = now;
            speeds = { yaw: yaw.speed, pitch: pitch.speed };
            viewRef.current = clampView({ ...viewRef.current, yaw: viewRef.current.yaw + yaw.distance, pitch: viewRef.current.pitch + pitch.distance }, latest.current.aspect);
            draw();

            if (Math.hypot(speeds.yaw, speeds.pitch) < GLIDE_STOP_SPEED) {
                motionRef.current = null;
            } else {
                frame = window.requestAnimationFrame(step);
            }
        };

        frame = window.requestAnimationFrame(step);
        motionRef.current = { kill: () => window.cancelAnimationFrame(frame) };
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const move = KEY_MOVES[event.key];

        if (!move || !interactive || !isReady || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }

        event.preventDefault();
        stopMotion();
        setHasLookedAround(true);

        const from = viewRef.current;
        const limited = clampView({ yaw: from.yaw, pitch: from.pitch + move.pitch, zoom: from.zoom * move.zoom }, aspect);
        // The yaw is left unwrapped, so a step across the back of the photo never turns the long way round.
        const target = { ...limited, yaw: from.yaw + move.yaw };

        if (reducedMotion) {
            show(target);

            return;
        }

        const camera = { ...from };

        motionRef.current = gsap.to(camera, { ...target, duration: TIMINGS.panoramaKeyStep, ease: 'power2.out', onUpdate: () => show(camera) });
    }

    return (
        <div ref={layerRef} className="scene scene--panorama" inert={!interactive}>
            <div
                ref={viewerRef}
                className={isDragging ? 'panorama panorama--dragging' : isOverCabinet ? 'panorama panorama--cabinet' : 'panorama'}
                role="img"
                aria-roledescription="360° view"
                aria-label={`${PANORAMA.alt} ${hint}.`}
                tabIndex={0}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onPointerLeave={() => setIsOverCabinet(false)}
                onKeyDown={onKeyDown}
            >
                <canvas ref={canvasRef} className="panorama__canvas" />
            </div>

            <p className={interactive && isReady && !hasLookedAround ? 'panorama__hint panorama__hint--visible ui-glass' : 'panorama__hint ui-glass'} aria-hidden="true">
                <svg className="ui-glass__icon" viewBox="0 0 16 16">
                    <path d="M4.5 4.5 1 8l3.5 3.5M11.5 4.5 15 8l-3.5 3.5M1 8h14" />
                </svg>
                {hint}
            </p>
        </div>
    );
}

/** Fetches the photo and decodes it off the main thread, so handing it to the GPU does not stall a frame. */
function decodedImage(src: string): Promise<HTMLImageElement> {
    const image = new Image();

    image.decoding = 'async';
    image.src = src;

    return image.decode().then(() => image);
}

function centreOf(points: Point[]): Point {
    const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 });

    return { x: sum.x / points.length, y: sum.y / points.length };
}

/** How far apart the first two pointers are, for a pinch. */
function spreadOf(points: Point[]): number {
    return Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
}
