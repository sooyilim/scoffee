/**
 * The arched doorway cut into the home page's paper (trial B of the way into
 * the café, src/cafeEntrance.ts). It starts small in the middle of the screen
 * and grows round the eye, keeping its shape, until it covers the whole
 * screen: walking through it, rather than a window that widens.
 */

export interface Screen {
    width: number;
    height: number;
}

export interface Doorway {
    /** The arch's top left corner and size, in pixels: its top is a half circle as wide as it is. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** The point it grows round, at eye height inside it. */
    pivotX: number;
    pivotY: number;
}

/** The doorway is this many times as tall as it is wide. */
export const DOORWAY_RATIO = 1.5;

/** The eye is this far down the doorway. */
const EYE_HEIGHT = 0.6;

/** A little past just covering the screen, so no corner of paper is left at the end. */
const COVER_MARGIN = 1.04;

/**
 * The doorway before the walk. Wide screens leave room for the words either
 * side of it; upright ones (`upright`), for the words above and below.
 */
export function startingDoorway(screen: Screen, upright: boolean): Doorway {
    const width = upright ? Math.min(screen.width * 0.56, screen.height * 0.32) : Math.min(screen.width * 0.24, 320, screen.height * 0.4);
    const height = width * DOORWAY_RATIO;
    const x = (screen.width - width) / 2;
    const y = (screen.height - height) / 2 + screen.height * 0.02;

    return { x, y, width, height, pivotX: screen.width / 2, pivotY: y + height * EYE_HEIGHT };
}

/** The doorway grown `scale` times round its eye. */
export function grownDoorway(start: Doorway, scale: number): Doorway {
    return {
        x: start.pivotX + (start.x - start.pivotX) * scale,
        y: start.pivotY + (start.y - start.pivotY) * scale,
        width: start.width * scale,
        height: start.height * scale,
        pivotX: start.pivotX,
        pivotY: start.pivotY,
    };
}

/** Whether the doorway covers the whole screen, its rounded top included. */
export function coversScreen(doorway: Doorway, screen: Screen): boolean {
    const radius = doorway.width / 2;
    const centreX = doorway.x + radius;
    const centreY = doorway.y + radius;

    if (doorway.x > 0 || doorway.x + doorway.width < screen.width || doorway.y + doorway.height < screen.height) {
        return false;
    }

    // Below the half circle's centre the doorway's sides are straight, so the top corners are inside it.
    if (centreY <= 0) {
        return true;
    }

    const reaches = (cornerX: number) => (cornerX - centreX) ** 2 + centreY ** 2 <= radius ** 2;

    return reaches(0) && reaches(screen.width);
}

/** How many times the doorway grows by the end of the walk: just enough to cover the screen. */
export function coveringScale(start: Doorway, screen: Screen): number {
    let low = 1;
    let high = 2;

    while (!coversScreen(grownDoorway(start, high), screen) && high < 1e4) {
        high *= 2;
    }

    for (let step = 0; step < 40; step++) {
        const middle = (low + high) / 2;

        if (coversScreen(grownDoorway(start, middle), screen)) {
            high = middle;
        } else {
            low = middle;
        }
    }

    return high * COVER_MARGIN;
}

/**
 * The doorway partway through the walk, `grow` from 0 to 1. It grows by the
 * same factor for each step, which reads as walking towards it at an even pace.
 */
export function doorwayAt(screen: Screen, grow: number, upright: boolean): Doorway {
    const start = startingDoorway(screen, upright);

    return grownDoorway(start, coveringScale(start, screen) ** grow);
}

/** The doorway's outline as an SVG path, for clip-path: straight sides, and a half circle on top. */
export function doorwayPath(doorway: Doorway): string {
    const radius = doorway.width / 2;
    const left = doorway.x;
    const right = doorway.x + doorway.width;
    const springing = doorway.y + radius;
    const foot = doorway.y + doorway.height;
    const at = (value: number) => value.toFixed(1);

    return `M ${at(left)} ${at(foot)} L ${at(left)} ${at(springing)} A ${at(radius)} ${at(radius)} 0 0 1 ${at(right)} ${at(springing)} L ${at(right)} ${at(foot)} Z`;
}
