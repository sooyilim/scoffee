/**
 * The 3D scone's motion as plain numbers: how a drag, a swipe or an arrow key
 * turns it, how it eases back to face the front when let go, and how the
 * layers share out the split. Angles are in degrees. SconeViewer runs these
 * every frame; keeping them here lets them be tested without a browser.
 */

/** How far the scone turns either way. */
export const TURN_LIMIT = 30;
/** Degrees per pixel dragged, before the resistance near the limit: 120 px reaches the limit's three quarters. */
export const TURN_PER_PIXEL = 0.25;
/** One press of an arrow key turns this far. */
export const KEY_TURN_STEP = 15;
/** How stiffly the scone returns to the front, in radians per second: it looks settled within a second and stops drawing after one and a half. */
export const RETURN_STIFFNESS = 7;

/** A value easing towards a target, and how fast it is moving. */
export interface Spring {
    value: number;
    velocity: number;
}

/**
 * The turn during a drag: the turn when it started plus the pixels moved,
 * pressed ever more softly against the limit, so it never goes past it.
 */
export function dragTurn(startTurn: number, pixels: number, limit = TURN_LIMIT): number {
    return press(release(startTurn, limit) + pixels * TURN_PER_PIXEL, limit);
}

/** An arrow key's turn: one step further that way, up to the limit. */
export function keyTurn(target: number, direction: -1 | 1, limit = TURN_LIMIT): number {
    return clamp(target + direction * KEY_TURN_STEP, -limit, limit);
}

/**
 * Moves a critically damped spring towards its target over a stretch of time:
 * it never overshoots, so a let-go scone settles facing the front without
 * swinging past it. Exact for any step, so a slow frame cannot unsettle it.
 */
export function stepSpring(spring: Spring, target: number, seconds: number, stiffness = RETURN_STIFFNESS): Spring {
    const offset = spring.value - target;
    const pull = spring.velocity + stiffness * offset;
    const decay = Math.exp(-stiffness * seconds);

    return {
        value: target + (offset + pull * seconds) * decay,
        velocity: (spring.velocity - stiffness * pull * seconds) * decay,
    };
}

/** True once the spring is close enough to its target, and slow enough, to stop drawing. */
export function isAtRest(spring: Spring, target: number): boolean {
    return Math.abs(spring.value - target) < 0.01 && Math.abs(spring.velocity) < 0.1;
}

/**
 * One layer's share of the split: the layers start one after another, each a
 * stagger after the last, and all finish together at 1.
 *
 * @param progress the whole split, 0 to 1
 * @param stagger the delay between layers, as a share of the whole split
 */
export function layerProgress(progress: number, index: number, count: number, stagger: number): number {
    const span = 1 - stagger * (count - 1);

    return clamp((progress - index * stagger) / span, 0, 1);
}

/** Slow out, faster through the middle, slow in: how each layer moves, and how the camera follows. */
export function easeInOut(progress: number): number {
    const t = clamp(progress, 0, 1);

    return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** A turn mapped to a soft limit: nearly one to one near the front, never reaching the limit. */
function press(raw: number, limit: number): number {
    return limit * Math.tanh(raw / limit);
}

/** The raw turn a pressed turn came from, so a new drag picks up where the last let go. */
function release(turn: number, limit: number): number {
    return limit * Math.atanh(clamp(turn / limit, -0.999, 0.999));
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}
