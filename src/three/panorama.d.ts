import type { MorphMesh } from '../scenes/cabinetMorph';

/** One frame of the move between the cabinet in the photo and the front-facing cabinet still. */
export interface PanoramaMorphStep {
    /** How far the cabinet has unfolded: 0 is where it lies in the photo, 1 is flat on the still's rect. */
    progress: number;
    /** How much of the cabinet's colour is the still's, how much of the rest of the photo shows, and how much of the mesh's margin, each 0 to 1. */
    blend: number;
    photo: number;
    margin: number;
    /** Where the still lies on the canvas once flat, in CSS pixels. */
    rect: { left: number; top: number; width: number; height: number };
}

/** Draws the café's 360° photo. Written in JavaScript (panorama.js), as three ships without types. */
export interface PanoramaRenderer {
    /** The largest texture this device can hold, in pixels along a side. */
    readonly maxTextureSize: number;
    /** The photo: a decoded 2:1 equirectangular image. */
    setImage(image: HTMLImageElement): void;
    /** The front-facing cabinet still, and the mesh that carries it to and from the cabinet in the photo. */
    setCabinet(image: HTMLImageElement, mesh: MorphMesh): void;
    /** The canvas's size in CSS pixels, and how many device pixels to draw for each. */
    setSize(width: number, height: number, pixelRatio: number): void;
    /**
     * Draws the view now: yaw and pitch in degrees (see PanoramaView), and the
     * field of view from top to bottom in degrees. With a step, it draws that
     * frame of the move over the photo.
     */
    render(yaw: number, pitch: number, verticalFov: number, step?: PanoramaMorphStep | null): void;
    dispose(): void;
}

export function createPanoramaRenderer(canvas: HTMLCanvasElement): PanoramaRenderer;
