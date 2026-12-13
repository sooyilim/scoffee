/**
 * The arithmetic behind the effects on the About book's page turns
 * (src/aboutBookEffects.ts): the shadow a turning page casts, the sheen on
 * it, how far a corner lifts, how a page bends, how its strips are lit, and
 * how a snapshot develops. There is no DOM here.
 *
 * A turn's share runs from 0, the leaf lying flat on the right, to 1, lying
 * flat on the left.
 */

export function smoothstep(from: number, to: number, value: number): number {
    const share = Math.min(1, Math.max(0, (value - from) / (to - from)));

    return share * share * (3 - 2 * share);
}

/** The shadow a turning page casts on the page under it on one side of the spine. */
export interface Cast {
    /** Opacity at its darkest, next to the turning page. */
    strength: number;
    /** Where it starts, in page widths out from the spine: the turning page's outer edge, or the spine once that edge is over the other side. */
    from: number;
    /** How far past that it fades out, in page widths. */
    reach: number;
}

/**
 * The shadows a turning page casts on the pages either side of the spine. It
 * darkens the page it uncovers as it lifts, then the page it lands on, most
 * while it stands upright, and the shadow reaches further the higher it is.
 */
export function castShadows(share: number): { left: Cast; right: Cast } {
    const angle = Math.PI * share;
    // Where the outer edge stands over the spread, in page widths from the spine (right is positive), and how high it is.
    const edge = Math.cos(angle);
    const height = Math.sin(angle);
    const reach = 0.12 + 0.38 * height;

    return {
        right: { strength: 0.5 * height * (1 - smoothstep(0.45, 0.95, share)), from: Math.max(0, edge), reach },
        left: { strength: 0.5 * height * smoothstep(0.05, 0.55, share), from: Math.max(0, -edge), reach },
    };
}

/**
 * Where the sheen on a turning page sits, as a share of the page width: on the
 * front from its outer edge towards the spine, on the back on from the spine,
 * so it seems to slide across as the page turns. Past 1 it is off the page.
 */
export function sheenPositions(share: number): { front: number; back: number } {
    return { front: 1.1 - share * 1.8, back: 0.2 + (share - 0.5) * 1.8 };
}

/** How near a corner, in page widths, the pointer starts to lift it. */
export const PEEL_ZONE = 0.32;

/** How far a page's outer bottom corner lifts, in page widths, for a pointer this far from it (in page widths): none outside the zone, more the nearer. */
export function peelLift(distance: number): number {
    return distance < PEEL_ZONE ? 0.05 + 0.1 * (1 - distance / PEEL_ZONE) : 0;
}

/** Degrees between a page's inner and outer edge at the height of its turn. */
export const BEND_DEGREES = 60;

/**
 * How far over each upright strip of a bending page has turned, in degrees,
 * spine first. The page bends most halfway over and lies flat at either end;
 * its outer edge leads the way it is going, and the bend gathers towards that
 * edge, as if the page were pulled by its corner.
 */
export function bendAngles(share: number, direction: 1 | -1, strips: number): number[] {
    const mean = 180 * share;
    const bend = BEND_DEGREES * Math.sin(Math.PI * share) * direction;

    return Array.from({ length: strips }, (_, index) => mean + bend * (Math.pow(index / (strips - 1), 1.5) - 0.5));
}

/**
 * The light on a strip of paper turned this many degrees from lying flat: as
 * the opacity of a dark shade, deepest edge-on, and of a pale sheen, brightest
 * just after it lifts.
 */
export function paperShading(degrees: number): { dark: number; light: number } {
    const facing = Math.abs(Math.cos((degrees * Math.PI) / 180));
    const lifted = Math.min(degrees, 180 - degrees);

    return {
        dark: 0.34 * Math.pow(1 - facing, 1.3),
        light: 0.22 * Math.exp(-Math.pow((lifted - 30) / 14, 2)),
    };
}

/**
 * A CSS filter for a snapshot developing like an instant photo, from 0 (pale,
 * flat and blank) to 1 (the photo as it is): the shapes come first, the
 * colour last.
 */
export function developFilter(progress: number): string {
    const rest = 1 - progress;

    return [
        `opacity(${Math.pow(progress, 0.8).toFixed(3)})`,
        `brightness(${(1 + 0.6 * rest).toFixed(3)})`,
        `contrast(${(0.3 + 0.7 * progress).toFixed(3)})`,
        `saturate(${(progress * progress).toFixed(3)})`,
        `sepia(${(0.4 * rest).toFixed(3)})`,
        `blur(${(1.6 * rest).toFixed(2)}px)`,
    ].join(' ');
}
