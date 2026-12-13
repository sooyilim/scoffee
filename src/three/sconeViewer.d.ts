/** Draws the 3D scone. Written in JavaScript (sconeViewer.js), as three ships without types. */

import type { DragZone, Point } from '../scenes/ingredientDrag';

/** A loaded scone model, ready to hand to a viewer. Shared: loading the same file again returns the same model. */
export interface SconeModel {
    /** How many layers it splits into, two or three: entries in SconeFrame.layers, top first. */
    readonly layerCount: number;
}

/** Everything that changes from one frame to the next. */
export interface SconeFrame {
    /** How far each layer has moved from together (0) to apart (1), top first. */
    layers: readonly number[];
    /** How far the ingredients have come out, from none (0) to all in place (1); the viewer staggers them. */
    appear: number;
    /** The camera, from framing the scone together (0) to framing it apart (1). */
    framing: number;
    /** The visitor's turn about the upright axis, in degrees; positive turns the front to the right. */
    turn: number;
    /** Tips the scone's top towards the camera, in degrees. */
    tilt?: number;
    /** Seconds on any steady clock, for the float. */
    time: number;
    /** How much the layers and the ingredients float, 0 to 1. */
    float: number;
    /** The ingredient the visitor points at in the list, which grows a little; null for none. */
    pointed?: string | null;
    /** The ingredient the visitor points at or holds on the canvas, by its index, which grows the same way; null for none. */
    lifted?: number | null;
}

/** A named ingredient under a point on the canvas, and where it floats now, in the layer of ingredientDrag.ts. */
export interface IngredientHit {
    readonly index: number;
    readonly kind: string;
    readonly home: Point;
    /** Half its width and height, in metres. */
    readonly half: Point;
}

/** Where an ingredient floats on the canvas, in CSS pixels from its top left, for its label. */
export interface IngredientAnchor {
    readonly kind: string;
    readonly x: number;
    readonly y: number;
}

/** What a frame drew, for the labels laid over it. */
export interface SconeDrawn {
    /** Where the scone's upright axis crosses the canvas, in CSS pixels from its left. */
    readonly middle: number;
    /** One for each labelled ingredient. */
    readonly anchors: readonly IngredientAnchor[];
}

export interface SconeViewer {
    /**
     * Shows a model, with these ingredients floating round it (see
     * ingredientShapes.js); resolves once the shaders are compiled, so the
     * first frame does not stall.
     */
    setModel(model: SconeModel, ingredients?: readonly string[]): Promise<void>;
    /** The canvas's size in CSS pixels, and how many device pixels to draw for each. */
    setSize(width: number, height: number, pixelRatio: number): void;
    /** Draws now, and says where the labelled ingredients landed. Does nothing before setModel, and returns null. */
    render(frame: SconeFrame): SconeDrawn | null;
    /** The room the ingredients may be moved in; null before setModel, or with no ingredients. */
    dragZone(): DragZone | null;
    /** The named ingredient drawn at this point of the canvas (CSS pixels from its top left), as of the last frame; null for none. */
    ingredientAt(x: number, y: number): IngredientHit | null;
    /** Where a point of the canvas falls on the plane an ingredient moves in; null if the plane is out of sight. */
    ingredientPoint(index: number, x: number, y: number): Point | null;
    /** Moves an ingredient to float about this point from the next frame on. */
    moveIngredient(index: number, point: Point): void;
    /** Frees the GPU and the WebGL context. The model stays loaded for the next viewer. */
    dispose(): void;
}

export function loadSconeModel(url: string): Promise<SconeModel>;

export function createSconeViewer(canvas: HTMLCanvasElement): SconeViewer;
