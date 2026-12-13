import { PANORAMA, type PanoramaView } from '../config/scenes';
import { TIMINGS } from '../config/timings';

/**
 * The 360° view's camera as plain numbers: how much it sees on a screen of a
 * given shape, how far it may look up, down and in, which way a drag turns it,
 * how a flick glides to a stop, and the short way round. Angles are in
 * degrees. The scene and the timelines both go through here, so every view on
 * screen keeps to the same limits.
 */

const RADIANS_PER_DEGREE = Math.PI / 180;
/** A flick's speed is measured over the last moments of the drag... */
const SPEED_WINDOW_MS = 100;
/** ...and counts for nothing if the pointer had come to rest before letting go. */
const REST_MS = 50;
/** A turn this long, in degrees, takes the full return time; zooming in or out twice counts as turning this far. */
const TURN_FOR_FULL_RETURN = 90;
const DEGREES_PER_ZOOM_DOUBLING = 30;
/** The shortest turn still takes this share of the return time. */
const SHORTEST_TURN_SHARE = 0.25;

/** Where the pointer was at a moment of a drag, in CSS pixels and milliseconds. */
export interface PointerSample {
    time: number;
    x: number;
    y: number;
}

/** The field of view from top to bottom, for a screen of this aspect ratio (width / height), at a zoom. */
export function verticalFov(aspect: number, zoom: number): number {
    const widest = Math.min(2 * atanDegrees(tanDegrees(PANORAMA.horizontalFov / 2) / aspect), PANORAMA.maxVerticalFov);

    return 2 * atanDegrees(tanDegrees(widest / 2) / zoom);
}

/**
 * Keeps a view within the limits: the zoom between the widest view and
 * maxZoom, the view's top and bottom edges inside lookUp and lookDown, and the
 * yaw within one turn.
 */
export function clampView(view: PanoramaView, aspect: number): PanoramaView {
    const zoom = clamp(view.zoom, 1, PANORAMA.maxZoom);
    const halfHeight = verticalFov(aspect, zoom) / 2;

    return {
        yaw: wrapDegrees(view.yaw),
        pitch: clamp(view.pitch, PANORAMA.lookDown + halfHeight, PANORAMA.lookUp - halfHeight),
        zoom,
    };
}

/** The yaw to turn to, so the camera goes the short way round to face `to`. */
export function nearestYaw(from: number, to: number): number {
    return from + wrapDegrees(to - from);
}

/** How far the view turns for each pixel dragged, so the photo stays under the pointer in the middle of the screen. */
export function degreesPerPixel(aspect: number, zoom: number, height: number): number {
    return (2 * tanDegrees(verticalFov(aspect, zoom) / 2)) / height / RADIANS_PER_DEGREE;
}

/** Dragging right turns the camera left, and dragging down tilts it up, so the photo follows the pointer. */
export function dragView(start: PanoramaView, dx: number, dy: number, perPixel: number): PanoramaView {
    return { ...start, yaw: start.yaw - dx * perPixel, pitch: start.pitch + dy * perPixel };
}

/** How fast the pointer was moving as it let go, in pixels per second; nothing if it had stopped. */
export function pointerSpeed(samples: readonly PointerSample[], now: number): { x: number; y: number } {
    const recent = samples.filter((sample) => now - sample.time <= SPEED_WINDOW_MS);
    const first = recent[0];
    const last = recent[recent.length - 1];

    if (recent.length < 2 || now - last.time > REST_MS || last.time === first.time) {
        return { x: 0, y: 0 };
    }

    const seconds = (last.time - first.time) / 1000;

    return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
}

/**
 * One frame of a glide after a flick: how far the view turns in `seconds` at
 * `speed` degrees per second, and the speed left. The speed decays
 * exponentially, so a flick travels the same distance at any frame rate.
 */
export function glide(speed: number, seconds: number): { distance: number; speed: number } {
    const kept = Math.exp(-seconds / TIMINGS.panoramaGlide);

    return { distance: speed * TIMINGS.panoramaGlide * (1 - kept), speed: speed * kept };
}

/**
 * The direction in the photo under a point of the screen, given as fractions
 * of its width and height from the top-left corner: the camera turns (yaw),
 * then tilts (pitch), as the renderer's does.
 */
export function directionAt(view: PanoramaView, aspect: number, point: { x: number; y: number }): { yaw: number; pitch: number } {
    const halfHeight = tanDegrees(verticalFov(aspect, view.zoom) / 2);
    const across = (2 * point.x - 1) * halfHeight * aspect;
    const up = (1 - 2 * point.y) * halfHeight;
    const pitch = view.pitch * RADIANS_PER_DEGREE;
    // Tilted by the pitch: how far the ray rises, and how far it reaches forward.
    const rise = up * Math.cos(pitch) + Math.sin(pitch);
    const forward = Math.cos(pitch) - up * Math.sin(pitch);

    return {
        yaw: wrapDegrees(view.yaw + atanDegrees2(across, forward)),
        pitch: atanDegrees2(rise, Math.hypot(across, forward)),
    };
}

/**
 * How long the camera takes to turn from one view to the other: the full
 * return time for a turn of TURN_FOR_FULL_RETURN or more, less for a shorter
 * one, but never so little that it jerks.
 */
export function turnDuration(from: PanoramaView, to: PanoramaView): number {
    const degrees = Math.hypot(wrapDegrees(to.yaw - from.yaw), to.pitch - from.pitch) + Math.abs(Math.log2(to.zoom / from.zoom)) * DEGREES_PER_ZOOM_DOUBLING;

    return TIMINGS.panoramaReturn * clamp(degrees / TURN_FOR_FULL_RETURN, SHORTEST_TURN_SHARE, 1);
}

/** An angle within -180 to 180. */
function wrapDegrees(angle: number): number {
    return ((((angle + 180) % 360) + 360) % 360) - 180;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

function tanDegrees(angle: number): number {
    return Math.tan(angle * RADIANS_PER_DEGREE);
}

function atanDegrees(value: number): number {
    return Math.atan(value) / RADIANS_PER_DEGREE;
}

function atanDegrees2(y: number, x: number): number {
    return Math.atan2(y, x) / RADIANS_PER_DEGREE;
}
