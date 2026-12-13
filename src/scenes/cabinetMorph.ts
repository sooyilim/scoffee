import { FLAVOURS, type FlavourId, type StillBox } from '../config/flavours';
import { CABINET_IN_PANORAMA, type PanoramaCabinet } from '../config/scenes';

/**
 * The cabinet in the 360° photo and on the front-facing still, point for
 * point. The move between the two views draws a mesh whose corners travel
 * from where a point of the cabinet lies in the photo to where it lies on the
 * still, while its colour turns from the photo's to the still's; a click on
 * the photo finds the point of the still under it. Angles are in degrees, as
 * in PanoramaView; points on the still are fractions of its size.
 */

/** A point on the still, from its top-left corner. Beyond its edges the fractions run below 0 or above 1. */
export interface StillPoint {
    u: number;
    v: number;
}

/** A direction in the 360° photo: yaw turns right from the photo's centre column, pitch looks up from the horizon. */
export interface Direction {
    yaw: number;
    pitch: number;
}

/** The mesh for the move: for each corner, its point on the still and its direction in the photo, and the triangles between them. */
export interface MorphMesh {
    /** u, v for each corner. */
    still: Float32Array;
    /** yaw, pitch for each corner. */
    angles: Float32Array;
    /** Three corners per triangle. */
    index: Uint16Array;
}

/** How the move looks at a point along it, each from 0 to 1. */
export interface MorphLook {
    /** How much of each point's colour is the still's rather than the photo's. */
    blend: number;
    /** How much of the rest of the photo still shows around the cabinet. */
    photo: number;
    /** How much of the mesh's margin still shows: the photo beyond the still's edges, which carries the photo's edges in. */
    margin: number;
}

/**
 * The mesh reaches this far beyond the still's sides, top and bottom: far
 * enough to cover the whole view of the cabinet at the start of the move, on a
 * phone or a wide screen, and no further, because a corner behind the camera
 * cannot be drawn.
 */
const MARGIN_SIDES = 0.1;
const MARGIN_TOP = 0.2;
const MARGIN_BOTTOM = 0.05;
const COLUMNS = 72;
/** No step between rows is longer than this on the still, or than this in the photo, so the mesh follows the marble top's collapse. */
const MAX_ROW_STEP = 0.025;
const MAX_ROW_STEP_DEGREES = 1;
/** Clicks are sought this far either side of the cabinet when solving for the still's column. */
const SEARCH_LOW = -1.5;
const SEARCH_HIGH = 2.5;
const SEARCH_STEPS = 40;

/** Where a point on the still lies in the photo. */
export function directionOf(point: StillPoint, cabinet: PanoramaCabinet = CABINET_IN_PANORAMA): Direction {
    const yaw = yawOf(point.u, cabinet);

    return { yaw, pitch: pitchAt(point.v, rowPitches(yaw, cabinet), cabinet) };
}

/** The point on the still that lies in this direction in the photo: the inverse of directionOf. */
export function stillPointAt(direction: Direction, cabinet: PanoramaCabinet = CABINET_IN_PANORAMA): StillPoint {
    // Measured from the middle of the cabinet, so a direction behind it never wraps round to its front.
    const middle = cabinet.yaws[1];
    const yaw = middle + wrapDegrees(direction.yaw - middle);
    let low = SEARCH_LOW;
    let high = SEARCH_HIGH;

    for (let step = 0; step < SEARCH_STEPS; step++) {
        const u = (low + high) / 2;

        if (yawOf(u, cabinet) < yaw) {
            low = u;
        } else {
            high = u;
        }
    }

    const u = (low + high) / 2;
    const pitches = rowPitches(yawOf(u, cabinet), cabinet);
    const segment = segmentFor((k) => pitches[k] < direction.pitch, cabinet.rows.length);
    const { v: v0 } = cabinet.rows[segment];
    const { v: v1 } = cabinet.rows[segment + 1];

    return { u, v: v0 + ((direction.pitch - pitches[segment]) / (pitches[segment + 1] - pitches[segment])) * (v1 - v0) };
}

/** The scone a click in this direction lands on, null for elsewhere on the cabinet, or undefined when it misses the cabinet. */
export function pickAt(direction: Direction, cabinet: PanoramaCabinet = CABINET_IN_PANORAMA): FlavourId | null | undefined {
    const point = stillPointAt(direction, cabinet);

    if (!contains(cabinet.cabinet, point)) {
        return undefined;
    }

    return FLAVOURS.find(({ hotspot }) => contains(hotspot, point))?.id ?? null;
}

/** The mesh over the still and its margin. Its rows fall on every row of the cabinet, and closer together where the photo stretches them. */
export function morphMesh(cabinet: PanoramaCabinet = CABINET_IN_PANORAMA): MorphMesh {
    const columns = Array.from({ length: COLUMNS + 1 }, (_, i) => -MARGIN_SIDES + (i / COLUMNS) * (1 + 2 * MARGIN_SIDES));
    const rows = meshRows(cabinet);
    const corners = columns.length * rows.length;
    const still = new Float32Array(corners * 2);
    const angles = new Float32Array(corners * 2);
    const index = new Uint16Array(COLUMNS * (rows.length - 1) * 6);

    columns.forEach((u, column) => {
        const yaw = yawOf(u, cabinet);
        const pitches = rowPitches(yaw, cabinet);

        rows.forEach((v, row) => {
            const corner = row * columns.length + column;

            still.set([u, v], corner * 2);
            angles.set([yaw, pitchAt(v, pitches, cabinet)], corner * 2);
        });
    });

    let next = 0;

    for (let row = 0; row < rows.length - 1; row++) {
        for (let column = 0; column < COLUMNS; column++) {
            const corner = row * columns.length + column;
            const below = corner + columns.length;

            index.set([corner, below, corner + 1, corner + 1, below, below + 1], next);
            next += 6;
        }
    }

    return { still, angles, index };
}

/** The photo first, turning into the still: the still's colour takes over through the middle of the move, as the rest of the photo and the margin fade out. */
export function morphLook(progress: number): MorphLook {
    return {
        blend: smoothstep(0.1, 0.9, progress),
        photo: 1 - smoothstep(0.35, 0.95, progress),
        margin: 1 - smoothstep(0.2, 0.8, progress),
    };
}

/** The rows of the mesh: the cabinet's rows, with steps between them short on both the still and the photo. */
function meshRows(cabinet: PanoramaCabinet): number[] {
    const middle = rowPitches(cabinet.yaws[1], cabinet);
    const knots = [-MARGIN_TOP, ...cabinet.rows.map((row) => row.v), 1 + MARGIN_BOTTOM].filter((v, i, all) => i === 0 || v > all[i - 1]);
    const rows = [knots[0]];

    for (let k = 0; k < knots.length - 1; k++) {
        const from = knots[k];
        const to = knots[k + 1];
        const degrees = Math.abs(pitchAt(to, middle, cabinet) - pitchAt(from, middle, cabinet));
        const steps = Math.max(1, Math.ceil((to - from) / MAX_ROW_STEP), Math.ceil(degrees / MAX_ROW_STEP_DEGREES));

        for (let step = 1; step <= steps; step++) {
            rows.push(from + ((to - from) * step) / steps);
        }
    }

    return rows;
}

/** The yaw of a column of the still: a smooth curve through the yaws of its left edge, middle and right edge. */
function yawOf(u: number, cabinet: PanoramaCabinet): number {
    return throughThree([0, 0.5, 1], cabinet.yaws, u);
}

/** The pitch of each row of the cabinet at a yaw. */
function rowPitches(yaw: number, cabinet: PanoramaCabinet): number[] {
    return cabinet.rows.map((row) => throughThree(cabinet.yaws, row.pitches, yaw));
}

/** The pitch of a point on the still, from the pitches of the rows above and below it at its yaw. */
function pitchAt(v: number, pitches: readonly number[], cabinet: PanoramaCabinet): number {
    const segment = segmentFor((k) => cabinet.rows[k].v > v, cabinet.rows.length);
    const { v: v0 } = cabinet.rows[segment];
    const { v: v1 } = cabinet.rows[segment + 1];

    return pitches[segment] + ((v - v0) / (v1 - v0)) * (pitches[segment + 1] - pitches[segment]);
}

/**
 * The pair of neighbouring rows to measure between: the first whose lower row
 * is past the point, or the first or last pair beyond the rows' ends.
 */
function segmentFor(isPast: (row: number) => boolean, count: number): number {
    for (let row = 1; row < count - 1; row++) {
        if (isPast(row)) {
            return row - 1;
        }
    }

    return count - 2;
}

/** The value at x of the parabola through three points. */
function throughThree(xs: readonly [number, number, number], ys: readonly [number, number, number], x: number): number {
    const [x0, x1, x2] = xs;
    const [y0, y1, y2] = ys;

    return (
        (y0 * ((x - x1) * (x - x2))) / ((x0 - x1) * (x0 - x2)) +
        (y1 * ((x - x0) * (x - x2))) / ((x1 - x0) * (x1 - x2)) +
        (y2 * ((x - x0) * (x - x1))) / ((x2 - x0) * (x2 - x1))
    );
}

function contains(box: StillBox, point: StillPoint): boolean {
    return point.u >= box.x && point.u <= box.x + box.width && point.v >= box.y && point.v <= box.y + box.height;
}

function smoothstep(from: number, to: number, value: number): number {
    const t = Math.min(Math.max((value - from) / (to - from), 0), 1);

    return t * t * (3 - 2 * t);
}

/** An angle within -180 to 180. */
function wrapDegrees(angle: number): number {
    return ((((angle + 180) % 360) + 360) % 360) - 180;
}
