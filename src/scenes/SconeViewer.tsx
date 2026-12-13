import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import type { IngredientShape, SconeModelFile } from '../config/models';
import { TIMINGS } from '../config/timings';
import { isCoarsePointer, usePrefersReducedMotion } from '../lib/capabilities';
import type { IngredientHit, SconeDrawn, SconeViewer as SconeRenderer } from '../three/sconeViewer.js';
import { placeIngredient, type Point } from './ingredientDrag';
import { labelOpacity, leaderFor } from './ingredientLabels';
import { dragTurn, easeInOut, isAtRest, keyTurn, layerProgress, stepSpring, type Spring } from './sconeTurn';

/** Sharper than this only costs fill rate; phones get less, as their screens are dense and their GPUs small. */
const MAX_PIXEL_RATIO = 2;
const MAX_PIXEL_RATIO_TOUCH = 1.5;
/** The delay between one layer starting to split and the next, as a share of the whole split. */
const STAGGER = TIMINGS.explodeStagger / TIMINGS.explode;
/** An arrow key's turn holds this long after the key comes up, then the scone eases back to the front. */
const KEY_HOLD_MS = 700;
/** A longer gap between frames (a background tab, a stall) counts as this long, so the turn never jumps. */
const MAX_STEP_SECONDS = 0.1;
/** The ingredients start to come out once the layers are this share of the way through their split. */
const INGREDIENTS_FROM = 0.3;
/** A name beside an ingredient stays at least this far inside the edge of the screen, in pixels. */
const LABEL_EDGE = 16;

/** What the timelines need from the 3D scone. */
export interface SconeHandle {
    /** How far the layers have split, from together (0) to apart (1), in time: the viewer staggers and eases each layer. */
    setSplit: (progress: number) => void;
}

/** A floating ingredient's name, as the flavour's list gives it. */
export interface IngredientLabel {
    shape: IngredientShape;
    name: string;
}

export interface SconeViewerProps {
    file: SconeModelFile;
    /** What it shows; read out with how to turn it. */
    label: string;
    /** The names shown beside the floating ingredients. */
    ingredientLabels: readonly IngredientLabel[];
    /** The ingredient the visitor points at in the list: it grows a little and its name lights up. */
    pointed: IngredientShape | null;
    /** False while the product is closed: nothing moves or draws. */
    active: boolean;
    /** The model or WebGL failed, so the photo must stand in. */
    onFailed: () => void;
    handleRef: Ref<SconeHandle>;
}

/** Where a drag started: the pointer's id and position, and the turn at that moment. */
interface Drag {
    pointer: number;
    x: number;
    turn: number;
}

/** An ingredient in the visitor's hand: the pointer holding it, which one it is, how big, where it was caught from its middle, and where it is now. */
interface Move {
    pointer: number;
    index: number;
    half: Point;
    offset: Point;
    at: Point;
}

/**
 * The open flavour's scone in 3D, on a transparent canvas over the blurred
 * cabinet. The timelines split it into its layers through the handle, and its
 * ingredients come out to float round it (built from code for now), each
 * named beside it once it has settled. The
 * visitor drags or swipes, or uses the left and right arrow keys when it has
 * focus, to turn it up to 30° either way; let go, it eases back to face the
 * front. Once it is apart, the visitor can also pick up a named ingredient and
 * put it down anywhere round the scone (ingredientDrag.ts); it floats on there
 * until the flavour closes. Pointing at one, or holding it, grows it a little
 * and lights its name. Once apart, the layers float gently, except with reduced motion.
 * Three.js and the model are fetched as soon as the visitor points at a scone
 * (see flavourAssets.ts); by the time this mounts they are usually ready.
 */
export function SconeViewer({ file, label, ingredientLabels, pointed, active, onFailed, handleRef }: SconeViewerProps) {
    const viewerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const labelsRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<SconeRenderer | null>(null);
    const layerCountRef = useRef(0);
    const splitRef = useRef(0);
    const turnRef = useRef<Spring>({ value: 0, velocity: 0 });
    const turnTargetRef = useRef(0);
    const dragRef = useRef<Drag | null>(null);
    const moveRef = useRef<Move | null>(null);
    /** The ingredient pointed at or held on the canvas, by its index, for the renderer. */
    const liftedRef = useRef<number | null>(null);
    const frameRef = useRef(0);
    const lastFrameRef = useRef(0);
    const keyTimerRef = useRef(0);
    const [isReady, setIsReady] = useState(false);
    const [isApart, setIsApart] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    /** The same ingredient, by its kind, to light its name. */
    const [lifted, setLifted] = useState<string | null>(null);
    const [hasHandled, setHasHandled] = useState(false);
    const reducedMotion = usePrefersReducedMotion();
    const latest = useRef({ active, reducedMotion, onFailed, pointed });
    const hint = isCoarsePointer() ? 'Swipe to turn it' : 'Drag, or use the arrow keys, to turn it';
    // Moving the ingredients is for pointers only, so the hint read out with the scone leaves it out.
    const shownHint = isCoarsePointer() ? 'Swipe to turn it, or drag an ingredient' : 'Drag the scone to turn it, or an ingredient to move it';

    // Runs first, so the effects and the frame loop read this render's values.
    useLayoutEffect(() => {
        latest.current = { active, reducedMotion, onFailed, pointed };
    });

    useImperativeHandle(
        handleRef,
        () => ({
            setSplit: (progress) => {
                splitRef.current = progress;
                setIsApart(progress >= 1);
                requestDraw();
            },
        }),
        [],
    );

    // The renderer starts on this canvas once three.js and the model are in; either failing leaves the photo to stand in.
    useEffect(() => {
        let cancelled = false;
        let renderer: SconeRenderer | null = null;

        import('../three/sconeViewer.js')
            .then(async ({ createSconeViewer, loadSconeModel }) => {
                const model = await loadSconeModel(file.src);
                const canvas = canvasRef.current;

                if (cancelled || !canvas) {
                    return;
                }

                renderer = createSconeViewer(canvas);
                rendererRef.current = renderer;
                layerCountRef.current = model.layerCount;
                await renderer.setModel(model, file.ingredients);

                if (!cancelled) {
                    fitToFrame();
                    setIsReady(true);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    latest.current.onFailed();
                }
            });

        return () => {
            cancelled = true;
            window.cancelAnimationFrame(frameRef.current);
            frameRef.current = 0;
            window.clearTimeout(keyTimerRef.current);
            renderer?.dispose();
            rendererRef.current = null;
        };
    }, [file.src]);

    useEffect(() => {
        const viewer = viewerRef.current;
        const canvas = canvasRef.current;

        if (!viewer || !canvas) {
            return;
        }

        const observer = new ResizeObserver(() => fitToFrame());
        // three.js restores a lost context itself; the scone then needs drawing again.
        const redraw = (): void => requestDraw();
        // A finger on an ingredient moves it every way, so the page must not take an up-and-down swipe as a scroll (touch-action allows pan-y).
        const holdStill = (event: TouchEvent): void => {
            const touch = event.touches[0];

            if (event.touches.length === 1 && touch && ingredientUnder(touch.clientX, touch.clientY)) {
                event.preventDefault();
            }
        };

        observer.observe(viewer);
        canvas.addEventListener('webglcontextrestored', redraw);
        viewer.addEventListener('touchstart', holdStill, { passive: false });

        return () => {
            observer.disconnect();
            canvas.removeEventListener('webglcontextrestored', redraw);
            viewer.removeEventListener('touchstart', holdStill);
        };
    }, []);

    // Opening the product again, or a change to reduced motion, picks the float up (or puts it down); pointing at an ingredient shows it.
    useEffect(() => {
        if (active) {
            requestDraw();
        }
    }, [active, reducedMotion, pointed]);

    /** Sizes the canvas to the viewer and draws at once, because resizing clears it. */
    function fitToFrame(): void {
        const viewer = viewerRef.current;
        const renderer = rendererRef.current;

        // The layout size, not the on-screen one: the reveal scales the frame, and the canvas scales with it.
        if (!viewer || !renderer || viewer.clientWidth === 0 || viewer.clientHeight === 0) {
            return;
        }

        renderer.setSize(viewer.clientWidth, viewer.clientHeight, Math.min(window.devicePixelRatio || 1, isCoarsePointer() ? MAX_PIXEL_RATIO_TOUCH : MAX_PIXEL_RATIO));
        draw(performance.now());
    }

    function requestDraw(): void {
        if (frameRef.current === 0) {
            frameRef.current = window.requestAnimationFrame(tick);
        }
    }

    /** One frame: the turn eases towards where it is headed, then the scone is drawn. Keeps going only while something moves. */
    function tick(now: number): void {
        frameRef.current = 0;

        const seconds = lastFrameRef.current === 0 ? 0 : Math.min((now - lastFrameRef.current) / 1000, MAX_STEP_SECONDS);

        lastFrameRef.current = now;

        if (!dragRef.current) {
            turnRef.current = stepSpring(turnRef.current, turnTargetRef.current, seconds);
        }

        draw(now);

        const turning = !dragRef.current && !isAtRest(turnRef.current, turnTargetRef.current);
        const floating = !latest.current.reducedMotion && splitRef.current > 0;

        if (latest.current.active && (turning || floating)) {
            requestDraw();
        } else {
            lastFrameRef.current = 0;
        }
    }

    function draw(now: number): void {
        const renderer = rendererRef.current;
        const split = splitRef.current;
        const framing = easeInOut(split);
        const count = layerCountRef.current;
        const appear = Math.min(Math.max((split - INGREDIENTS_FROM) / (1 - INGREDIENTS_FROM), 0), 1);
        const drawn = renderer?.render({
            layers: Array.from({ length: count }, (_, index) => easeInOut(layerProgress(split, index, count, STAGGER))),
            appear,
            framing,
            turn: turnRef.current.value,
            time: now / 1000,
            float: latest.current.reducedMotion ? 0 : framing,
            pointed: latest.current.pointed,
            lifted: liftedRef.current,
        });

        if (drawn) {
            placeLabels(drawn, appear);
        }
    }

    /** Puts each ingredient's name beside it, on the side away from the scone, joined to it by a leader. */
    function placeLabels({ middle, anchors }: SconeDrawn, appear: number): void {
        const labels = labelsRef.current;
        const viewer = viewerRef.current;

        if (!labels || !viewer) {
            return;
        }

        const opacity = labelOpacity(appear);

        labels.style.opacity = String(opacity);

        if (opacity === 0) {
            return;
        }

        // Every read before any write, so the frame lays out once.
        const width = viewer.clientWidth;
        const { left } = viewer.getBoundingClientRect();
        const names = anchors.map(({ kind }) => labels.querySelector<HTMLElement>(`[data-name="${kind}"]`));
        const nameWidths = names.map((name) => name?.offsetWidth ?? 0);

        anchors.forEach(({ kind, x, y }, index) => {
            const line = labels.querySelector<SVGLineElement>(`[data-leader="${kind}"]`);
            const dot = labels.querySelector<SVGCircleElement>(`[data-anchor="${kind}"]`);
            const name = names[index];

            if (!line || !dot || !name) {
                return;
            }

            const { side, from, to } = leaderFor(x, middle, width, { left: LABEL_EDGE - left, right: window.innerWidth - LABEL_EDGE - left, name: nameWidths[index] });

            line.setAttribute('x1', String(from));
            line.setAttribute('x2', String(to));
            line.setAttribute('y1', String(y));
            line.setAttribute('y2', String(y));
            dot.setAttribute('cx', String(from));
            dot.setAttribute('cy', String(y));
            name.style.left = `${to}px`;
            name.style.top = `${y}px`;
            // Set here rather than through React, which owns the class: a render would wipe it until the next frame.
            name.dataset.side = side;
        });
    }

    /** A point on the screen as a point of the canvas, in CSS pixels from its top left: the reveal may still be scaling the frame. */
    function canvasPoint(clientX: number, clientY: number): Point | null {
        const canvas = canvasRef.current;
        const box = canvas?.getBoundingClientRect();

        if (!canvas || !box || box.width === 0 || box.height === 0) {
            return null;
        }

        return { x: ((clientX - box.left) / box.width) * canvas.clientWidth, y: ((clientY - box.top) / box.height) * canvas.clientHeight };
    }

    /** The named ingredient under a point on the screen, once the scone is apart; null for none. */
    function ingredientUnder(clientX: number, clientY: number): IngredientHit | null {
        const renderer = rendererRef.current;
        const point = canvasPoint(clientX, clientY);

        return renderer && point && splitRef.current >= 1 ? renderer.ingredientAt(point.x, point.y) : null;
    }

    /** Picks out the ingredient pointed at or held on the canvas, or none. */
    function lift(hit: IngredientHit | null): void {
        const index = hit?.index ?? null;

        if (liftedRef.current !== index) {
            liftedRef.current = index;
            setLifted(hit?.kind ?? null);
            requestDraw();
        }
    }

    /** Takes the held ingredient to the point on the screen, as far as the room round the scone allows. */
    function carry(move: Move, clientX: number, clientY: number): void {
        const renderer = rendererRef.current;
        const zone = renderer?.dragZone();
        const point = canvasPoint(clientX, clientY);
        const reached = renderer && point ? renderer.ingredientPoint(move.index, point.x, point.y) : null;

        if (!renderer || !zone || !reached) {
            return;
        }

        move.at = placeIngredient({ x: reached.x + move.offset.x, y: reached.y + move.offset.y }, move.half, zone, move.at);
        renderer.moveIngredient(move.index, move.at);
        setHasHandled(true);
        requestDraw();
    }

    function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
        if (!isReady || dragRef.current || moveRef.current || (event.pointerType === 'mouse' && event.button !== 0)) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);

        // Caught on an ingredient, the drag moves it; anywhere else, it turns the scone.
        const hit = ingredientUnder(event.clientX, event.clientY);
        const point = canvasPoint(event.clientX, event.clientY);
        const caught = hit && point ? rendererRef.current?.ingredientPoint(hit.index, point.x, point.y) : null;

        if (hit && caught) {
            moveRef.current = { pointer: event.pointerId, index: hit.index, half: hit.half, offset: { x: hit.home.x - caught.x, y: hit.home.y - caught.y }, at: hit.home };
            lift(hit);
            setIsDragging(true);

            return;
        }

        dragRef.current = { pointer: event.pointerId, x: event.clientX, turn: turnRef.current.value };
        turnRef.current = { value: turnRef.current.value, velocity: 0 };
        setIsDragging(true);
    }

    function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
        const move = moveRef.current;
        const drag = dragRef.current;

        if (move) {
            if (move.pointer === event.pointerId) {
                carry(move, event.clientX, event.clientY);
            }

            return;
        }

        if (!drag) {
            // A mouse passing over an ingredient picks it out, to show it can be picked up.
            if (event.pointerType === 'mouse') {
                lift(ingredientUnder(event.clientX, event.clientY));
            }

            return;
        }

        if (drag.pointer !== event.pointerId) {
            return;
        }

        turnRef.current = { value: dragTurn(drag.turn, event.clientX - drag.x), velocity: 0 };
        setHasHandled(true);
        requestDraw();
    }

    function onPointerEnd(event: PointerEvent<HTMLDivElement>): void {
        if (moveRef.current?.pointer === event.pointerId) {
            moveRef.current = null;
            setIsDragging(false);
            // Let go, a mouse still over the ingredient keeps it picked out; a finger lifts off it.
            lift(event.pointerType === 'mouse' && event.type === 'pointerup' ? ingredientUnder(event.clientX, event.clientY) : null);

            return;
        }

        if (dragRef.current?.pointer !== event.pointerId) {
            return;
        }

        dragRef.current = null;
        turnTargetRef.current = 0;
        setIsDragging(false);
        requestDraw();
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;

        if (direction === 0 || !isReady || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }

        event.preventDefault();
        window.clearTimeout(keyTimerRef.current);
        turnTargetRef.current = keyTurn(turnTargetRef.current, direction);
        setHasHandled(true);
        requestDraw();
    }

    /** A mouse leaving the scone lets go of the ingredient it picked out; one being carried keeps hold of its pointer. */
    function onPointerLeave(): void {
        if (!moveRef.current) {
            lift(null);
        }
    }

    function onKeyUp(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
            return;
        }

        window.clearTimeout(keyTimerRef.current);
        keyTimerRef.current = window.setTimeout(() => {
            turnTargetRef.current = 0;
            requestDraw();
        }, KEY_HOLD_MS);
    }

    const className = ['scone-viewer', isReady && 'scone-viewer--ready', isDragging && 'scone-viewer--dragging'].filter(Boolean).join(' ');

    return (
        <div
            ref={viewerRef}
            className={className}
            role="img"
            aria-roledescription="3D model"
            aria-label={`${label} ${hint}.`}
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onPointerLeave={onPointerLeave}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
        >
            <canvas ref={canvasRef} className="scone-viewer__canvas" />

            {/* Hidden from screen readers: the list beside the scone names the same ingredients. */}
            <div ref={labelsRef} className="scone-viewer__labels" aria-hidden="true">
                <svg className="scone-viewer__leaders">
                    {ingredientLabels.map(({ shape }) => (
                        <g key={shape}>
                            <line className="scone-viewer__leader" data-leader={shape} />
                            <circle className="scone-viewer__anchor" data-anchor={shape} r={2.5} />
                        </g>
                    ))}
                </svg>
                {ingredientLabels.map(({ shape, name }) => (
                    <span key={shape} className={shape === pointed || shape === lifted ? 'scone-viewer__name scone-viewer__name--pointed' : 'scone-viewer__name'} data-name={shape}>
                        {name}
                    </span>
                ))}
            </div>

            <p className={isReady && isApart && !hasHandled ? 'scone-viewer__hint scone-viewer__hint--visible ui-glass' : 'scone-viewer__hint ui-glass'} aria-hidden="true">
                <svg className="ui-glass__icon" viewBox="0 0 16 16">
                    <path d="M4.5 4.5 1 8l3.5 3.5M11.5 4.5 15 8l-3.5 3.5M1 8h14" />
                </svg>
                {shownHint}
            </p>
        </div>
    );
}
