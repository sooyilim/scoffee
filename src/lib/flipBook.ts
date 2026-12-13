/**
 * The page logic of a flip book, used by the About section on the home page:
 * which page sits on which leaf, what a spread shows, how the leaves stack
 * while one turns, and whether a page let go mid-turn goes over. There is no
 * DOM here; src/aboutBook.ts builds the book and moves its leaves.
 */

/** One sheet of the book: the page on its front (read on the right) and the page on its back (read on the left once it has turned). Null is a blank back. */
export interface Leaf {
    front: number;
    back: number | null;
}

export interface BookPlan {
    /** Pages in view at once: two on a wide screen, one on a phone. */
    pagesPerSpread: 1 | 2;
    /** The first page. The book opens on it lying flat on the left, where it never turns; null on a phone, where every page turns. */
    opening: number | null;
    leaves: Leaf[];
    /** The last page, which never turns: it lies on the right, under every leaf. Null is a blank endpaper there, when the last page has landed on the back of a leaf. */
    base: number | null;
}

/** A page let go slowly goes over from this share of its turn, and falls back below it. */
export const FINISH_FROM = 0.4;

/** A page let go faster than this, in turns per second, follows its flick whatever its progress. */
export const FLICK_SPEED = 1.5;

/**
 * Lays the pages, in reading order, onto leaves. With two pages to a spread
 * the book lies open from the start: the first page stays on the left and
 * each leaf after it carries a page on either side. The last page lies on the
 * right under them all, unless it falls on the left of the last spread: then
 * it is the back of the last leaf, and a blank endpaper lies on the right.
 * With one page to a spread every page but the last gets its own leaf, with a
 * blank back.
 */
export function planBook(pageCount: number, pagesPerSpread: 1 | 2): BookPlan {
    if (pageCount < 2) {
        throw new RangeError('A book needs at least two pages: a first and a last.');
    }

    if (pagesPerSpread === 1) {
        return {
            pagesPerSpread,
            opening: null,
            leaves: Array.from({ length: pageCount - 1 }, (_, page) => ({ front: page, back: null })),
            base: pageCount - 1,
        };
    }

    const endsOnTheLeft = pageCount % 2 === 1;
    const lastOnLeaves = endsOnTheLeft ? pageCount - 1 : pageCount - 2;
    const leaves: Leaf[] = [];

    for (let page = 1; page <= lastOnLeaves; page += 2) {
        leaves.push({ front: page, back: page + 1 });
    }

    return { pagesPerSpread, opening: 0, leaves, base: endsOnTheLeft ? null : pageCount - 1 };
}

/** Spread 0 is where the book opens; each turned leaf moves on one. */
export function spreadCount(plan: BookPlan): number {
    return plan.leaves.length + 1;
}

/** The pages in view in a spread, left to right. */
export function pagesInSpread(plan: BookPlan, spread: number): number[] {
    const left = plan.pagesPerSpread === 1 ? null : spread === 0 ? plan.opening : plan.leaves[spread - 1].back;
    const right = spread < plan.leaves.length ? plan.leaves[spread].front : plan.base;

    return [left, right].filter((page): page is number => page !== null);
}

/** The spread a page is seen in, so a reader keeps their place when the book changes shape. */
export function spreadShowing(plan: BookPlan, page: number): number {
    for (let spread = 0; spread < spreadCount(plan); spread++) {
        if (pagesInSpread(plan, spread).includes(page)) {
            return spread;
        }
    }

    return 0;
}

/**
 * The stacking order of the leaves. On the left the last leaf turned lies on
 * top, on the right the next one to turn does, and a turning leaf rises above
 * both while it crosses the spine.
 */
export function leafStacking(leafCount: number, spread: number, turningLeaf: number | null = null): number[] {
    return Array.from({ length: leafCount }, (_, leaf) => {
        if (leaf === turningLeaf) {
            return leafCount * 2 + 1;
        }

        return leaf < spread ? leaf + 1 : leafCount * 2 - leaf;
    });
}

/** A turn under way: the leaf turning, forwards (1) or back (-1), and how far it has gone (0 to 1). */
export interface TurnState {
    leaf: number;
    direction: 1 | -1;
    progress: number;
}

export interface LeafPlace {
    side: 'left' | 'right';
    /** Pages down from the top of that side's fan; fractional while a page turns, so the fans close up smoothly. */
    depth: number;
}

/** Each page further down a fan is drawn this much smaller. */
export const FAN_SHRINK = 0.07;

/** How far the first page down a fan peeks out past the page above it, in page widths. Deeper pages peek out less and less. */
export const FAN_EDGE = 0.15;

/**
 * While a page turns, the fan it leaves closes up by this share of the turn,
 * so the page underneath is in place before the gap at the spine shows...
 */
export const UNCOVERED_BY = 0.35;

/** ...and the fan it lands on only sinks from this share, once the turning page is there to cover it. */
export const COVERED_FROM = 0.65;

/**
 * Where a leaf lies in the fans of pages either side of the spine. The leaf
 * that is turning is on top of the side it is leaving. Pass the leaf count as
 * the leaf to place the base, always at the bottom on the right, and -1 to
 * place the opening page, always at the bottom on the left.
 */
export function leafPlace(leaf: number, spread: number, turn: TurnState | null = null): LeafPlace {
    if (turn?.leaf === leaf) {
        return { side: turn.direction === 1 ? 'right' : 'left', depth: 0 };
    }

    const onLeft = turn ? leaf < turn.leaf : leaf < spread;
    const side = onLeft ? 'left' : 'right';
    const restingDepth = onLeft ? spread - 1 - leaf : leaf - spread;

    if (!turn) {
        return { side, depth: restingDepth };
    }

    // A forward turn leaves the right fan and lands on the left; a turn back does the opposite.
    const leaving = (turn.direction === 1) === (side === 'right');
    const shift = leaving ? -Math.min(1, turn.progress / UNCOVERED_BY) : Math.max(0, (turn.progress - COVERED_FROM) / (1 - COVERED_FROM));

    return { side, depth: restingDepth + shift };
}

/**
 * How a page sits in its fan: drawn smaller about the spine and slid outwards
 * so its outer edge peeks past the pages above. Amount 0 stacks every page
 * exactly (a closed book, or a phone), 1 fans them fully.
 */
export function fanPose(depth: number, pageWidth: number, amount: number): { shift: number; scale: number } {
    const spreadDepth = Math.max(0, depth) * amount;
    const scale = 1 - FAN_SHRINK * spreadDepth;
    const edge = FAN_EDGE * Math.sqrt(spreadDepth);

    return { shift: pageWidth * (1 + edge - scale), scale };
}

/**
 * How far a drag has carried a turn, from 0 where it started to 1 all the way
 * over. A forward turn pulls the page to the left, a backward one to the right.
 */
export function dragProgress(dragX: number, pageWidth: number, direction: 1 | -1): number {
    if (pageWidth <= 0) {
        return 0;
    }

    return Math.min(1, Math.max(0, (-dragX * direction) / pageWidth));
}

/** Whether a page let go mid-turn goes over. Speed is in turns per second, positive towards going over. */
export function finishesTurn(progress: number, speed: number): boolean {
    if (Math.abs(speed) >= FLICK_SPEED) {
        return speed > 0;
    }

    return progress >= FINISH_FROM;
}

/**
 * A spread's name, for its dot under the book and for screen readers:
 * "Pages 1–2 of 7" or "Page 7 of 7" for numbered pages. Pages with a name
 * instead of a number ("Cover", "The end") are named only when no numbered
 * page is in view.
 */
export function spreadLabel(labels: string[], numberedPages: number): string {
    const numbers = labels.filter((label) => /^\d+$/.test(label));

    if (numbers.length === 0) {
        return labels.join(' · ');
    }

    if (numbers.length === 1) {
        return `Page ${numbers[0]} of ${numberedPages}`;
    }

    return `Pages ${numbers[0]}–${numbers[numbers.length - 1]} of ${numberedPages}`;
}
