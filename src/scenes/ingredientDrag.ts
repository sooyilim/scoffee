/**
 * Where a floating ingredient may be put down: the visitor drags it about the
 * scone, anywhere in the frame the camera shows, but never onto the scone. The
 * scone keeps its place in the middle. Distances are metres in the ingredients'
 * own layer, from the middle of the scone once it is apart: x to the right, y
 * up. SconeViewer runs this on every move of a drag; keeping it here lets it be
 * tested without a browser.
 */

export interface Point {
    x: number;
    y: number;
}

/** The room the ingredients have to move in. */
export interface DragZone {
    /** The frame round the scone and its ingredients: an ingredient stays wholly inside it. */
    frame: { min: Point; max: Point };
    /** Half the width and height of the scone apart: an ingredient stays wholly outside this, a rounded rectangle about the middle. */
    scone: Point;
}

/** How square the scone's rounded rectangle is: 2 would be an ellipse; higher comes closer to its bounding box. */
export const SCONE_ROUNDNESS = 4;
/** Dragged onto the scone, an ingredient slides round its edge in steps this long (metres)... */
const SLIDE_STEP = 0.001;
/** ...and this many at most on one move of the pointer. */
const SLIDE_STEPS = 400;

/**
 * Where an ingredient this big (half its width and height) goes when the
 * visitor drags it to a point: kept inside the frame, and never onto the
 * scone. A point clear of the scone is taken as it is. A point on the scone
 * stops the ingredient at the scone's edge, on the side it came from, and lets
 * it slide round the edge as the point moves on, as if the scone were in the
 * way; without where it came from, it is pushed straight out from the middle.
 */
export function placeIngredient(point: Point, half: Point, zone: DragZone, from?: Point): Point {
    const { min, max } = zone.frame;
    const lowest = { x: Math.min(min.x + half.x, 0), y: Math.min(min.y + half.y, 0) };
    const highest = { x: Math.max(max.x - half.x, 0), y: Math.max(max.y - half.y, 0) };
    const clear = { x: zone.scone.x + half.x, y: zone.scone.y + half.y };
    const target = { x: clamp(point.x, lowest.x, highest.x), y: clamp(point.y, lowest.y, highest.y) };

    if (sconeReach(target.x, target.y, clear) >= 1) {
        return target;
    }

    if (!from) {
        return pushOut(target, lowest, highest, clear);
    }

    let here = pushOut({ x: clamp(from.x, lowest.x, highest.x), y: clamp(from.y, lowest.y, highest.y) }, lowest, highest, clear);

    for (let step = 0; step < SLIDE_STEPS; step += 1) {
        const away = Math.hypot(target.x - here.x, target.y - here.y);

        if (away < 1e-9) {
            break;
        }

        const share = Math.min(SLIDE_STEP / away, 1);
        const next = pushOut({ x: here.x + (target.x - here.x) * share, y: here.y + (target.y - here.y) * share }, lowest, highest, clear);

        if (Math.hypot(next.x - here.x, next.y - here.y) < SLIDE_STEP * 1e-3) {
            break;
        }

        here = next;
    }

    return here;
}

/**
 * Pushes a point inside the frame straight out from the middle to the
 * scone's edge, if it is on the scone; where the frame leaves no room above
 * or below the scone, out to the side instead.
 */
function pushOut(point: Point, lowest: Point, highest: Point, clear: Point): Point {
    let { x, y } = point;
    const reach = sconeReach(x, y, clear);

    if (reach >= 1) {
        return { x, y };
    }

    if (reach === 0) {
        // Dropped dead on the middle: out to the right, level with it.
        x = clear.x;
        y = 0;
    } else {
        const scale = reach ** (-1 / SCONE_ROUNDNESS);

        x *= scale;
        y = clamp(y * scale, lowest.y, highest.y);

        if (sconeReach(x, y, clear) < 1) {
            x = Math.sign(x || 1) * clear.x * (1 - Math.abs(y / clear.y) ** SCONE_ROUNDNESS) ** (1 / SCONE_ROUNDNESS);
        }
    }

    return { x: clamp(x, lowest.x, highest.x), y };
}

/** Below 1 inside the scone's rounded rectangle, 1 on its edge, above 1 outside. */
function sconeReach(x: number, y: number, clear: Point): number {
    return Math.abs(x / clear.x) ** SCONE_ROUNDNESS + Math.abs(y / clear.y) ** SCONE_ROUNDNESS;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}
