import { describe, expect, it } from 'vitest';
import { dragProgress, FAN_EDGE, fanPose, finishesTurn, leafPlace, leafStacking, pagesInSpread, planBook, spreadCount, spreadLabel, spreadShowing } from './flipBook';

/** A book with an even number of pages, so its last page lies on the right. The About book's seven are odd: see planBook's own tests. */
const PAGE_COUNT = 8;

describe('planBook', () => {
    it('opens on the first page on the left, puts two pages on each leaf after it, and keeps the last page as the base', () => {
        expect(planBook(PAGE_COUNT, 2)).toEqual({
            pagesPerSpread: 2,
            opening: 0,
            leaves: [
                { front: 1, back: 2 },
                { front: 3, back: 4 },
                { front: 5, back: 6 },
            ],
            base: 7,
        });
    });

    it('ends with the last page on the left and a blank endpaper on the right when the pages are odd in number', () => {
        const plan = planBook(7, 2);

        expect(plan).toEqual({
            pagesPerSpread: 2,
            opening: 0,
            leaves: [
                { front: 1, back: 2 },
                { front: 3, back: 4 },
                { front: 5, back: 6 },
            ],
            base: null,
        });
        expect(spreadCount(plan)).toBe(4);
        expect(pagesInSpread(plan, 3)).toEqual([6]);
    });

    it('gives every page but the last its own leaf with a blank back on a phone', () => {
        const plan = planBook(PAGE_COUNT, 1);

        expect(plan.opening).toBeNull();
        expect(plan.leaves).toHaveLength(7);
        expect(plan.leaves.every((leaf, index) => leaf.front === index && leaf.back === null)).toBe(true);
        expect(plan.base).toBe(7);
    });

    it('refuses a book without both a first and a last page', () => {
        expect(() => planBook(1, 2)).toThrow(RangeError);
    });
});

describe('pagesInSpread', () => {
    const open = planBook(PAGE_COUNT, 2);
    const phone = planBook(PAGE_COUNT, 1);

    it('opens on the first two pages', () => {
        expect(pagesInSpread(open, 0)).toEqual([0, 1]);
    });

    it('shows the back of the last turned leaf on the left and the next front on the right', () => {
        expect(spreadCount(open)).toBe(4);
        expect(pagesInSpread(open, 1)).toEqual([2, 3]);
        expect(pagesInSpread(open, 2)).toEqual([4, 5]);
    });

    it('ends on the last story page beside the base', () => {
        expect(pagesInSpread(open, 3)).toEqual([6, 7]);
    });

    it('shows one page at a time on a phone, ending on the base', () => {
        expect(spreadCount(phone)).toBe(8);
        expect(pagesInSpread(phone, 0)).toEqual([0]);
        expect(pagesInSpread(phone, 7)).toEqual([7]);
    });
});

describe('spreadShowing', () => {
    it('keeps the reader on the same page when the book switches between one and two pages', () => {
        const open = planBook(PAGE_COUNT, 2);
        const phone = planBook(PAGE_COUNT, 1);

        expect(spreadShowing(phone, pagesInSpread(open, 1)[0])).toBe(2);
        expect(spreadShowing(open, pagesInSpread(phone, 5)[0])).toBe(2);
        expect(spreadShowing(open, 7)).toBe(3);
    });
});

describe('leafStacking', () => {
    it('stacks the next leaf to turn on top on the right, and the last turned on top on the left', () => {
        const order = leafStacking(4, 2);

        expect(order[1]).toBeGreaterThan(order[0]);
        expect(order[2]).toBeGreaterThan(order[3]);
    });

    it('lifts a turning leaf above every other', () => {
        const order = leafStacking(4, 1, 1);

        expect(Math.max(...order)).toBe(order[1]);
        expect(new Set(order).size).toBe(4);
    });
});

describe('leafPlace', () => {
    it('fans the turned leaves to the left and the rest, then the base, to the right', () => {
        expect([0, 1, 2, 3, 4].map((leaf) => leafPlace(leaf, 2))).toEqual([
            { side: 'left', depth: 1 },
            { side: 'left', depth: 0 },
            { side: 'right', depth: 0 },
            { side: 'right', depth: 1 },
            { side: 'right', depth: 2 },
        ]);
    });

    it('keeps the turning leaf on top, closes up the fan it leaves early and sinks the fan it lands on late', () => {
        const early = { leaf: 2, direction: 1 as const, progress: 0.2 };
        const late = { leaf: 2, direction: 1 as const, progress: 0.9 };

        expect(leafPlace(2, 2, early)).toEqual({ side: 'right', depth: 0 });
        expect(leafPlace(3, 2, early).depth).toBeGreaterThan(0);
        expect(leafPlace(3, 2, early).depth).toBeLessThan(1);
        expect(leafPlace(1, 2, early)).toEqual({ side: 'left', depth: 0 });

        expect(leafPlace(3, 2, late)).toEqual({ side: 'right', depth: 0 });
        expect(leafPlace(1, 2, late).depth).toBeGreaterThan(0);
        expect(leafPlace(1, 2, late).depth).toBeLessThan(1);
    });

    it('keeps the opening page at the bottom of the left fan', () => {
        expect(leafPlace(-1, 0)).toEqual({ side: 'left', depth: 0 });
        expect(leafPlace(-1, 2)).toEqual({ side: 'left', depth: 2 });
    });

    it('lands every leaf where it would rest once a turn back is complete', () => {
        const turn = { leaf: 1, direction: -1 as const, progress: 1 };

        expect(leafPlace(0, 2, turn)).toEqual(leafPlace(0, 1));
        expect(leafPlace(2, 2, turn)).toEqual(leafPlace(2, 1));
    });
});

describe('fanPose', () => {
    it('leaves the top page as it is', () => {
        expect(fanPose(0, 400, 1)).toEqual({ shift: 0, scale: 1 });
    });

    it('lets the next page peek out by a fixed share of a page width', () => {
        const { shift, scale } = fanPose(1, 400, 1);

        expect(scale).toBeLessThan(1);
        expect(shift + 400 * scale - 400).toBeCloseTo(400 * FAN_EDGE);
    });

    it('stacks every page exactly when the fan is closed', () => {
        expect(fanPose(3, 400, 0)).toEqual({ shift: 0, scale: 1 });
    });
});

describe('dragProgress', () => {
    it('follows a leftward drag forwards and a rightward drag backwards, one page width for a full turn', () => {
        expect(dragProgress(-150, 300, 1)).toBe(0.5);
        expect(dragProgress(75, 300, -1)).toBe(0.25);
    });

    it('stays between where the turn started and all the way over', () => {
        expect(dragProgress(80, 300, 1)).toBe(0);
        expect(dragProgress(-900, 300, 1)).toBe(1);
        expect(dragProgress(-50, 0, 1)).toBe(0);
    });
});

describe('finishesTurn', () => {
    it('goes over once a slow drag is past the threshold, and falls back before it', () => {
        expect(finishesTurn(0.45, 0.2)).toBe(true);
        expect(finishesTurn(0.3, 0.2)).toBe(false);
    });

    it('follows a flick whatever the progress', () => {
        expect(finishesTurn(0.1, 2)).toBe(true);
        expect(finishesTurn(0.9, -2)).toBe(false);
    });
});

describe('spreadLabel', () => {
    it('counts the numbered pages in view', () => {
        expect(spreadLabel(['1', '2'], 7)).toBe('Pages 1–2 of 7');
        expect(spreadLabel(['7', 'The end'], 7)).toBe('Page 7 of 7');
    });

    it('names a page without a number when it is alone', () => {
        expect(spreadLabel(['Cover'], 7)).toBe('Cover');
    });
});
