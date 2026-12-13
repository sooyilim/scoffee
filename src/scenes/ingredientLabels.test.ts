import { describe, expect, it } from 'vitest';
import { LEADER_GAP, LEADER_REACH, NAME_GAP, labelOpacity, leaderFor } from './ingredientLabels';

describe('the leader from an ingredient to its name', () => {
    it('runs out to the left for an ingredient left of the scone', () => {
        const leader = leaderFor(200, 500, 1000);

        expect(leader.side).toBe('left');
        expect(leader.from).toBeCloseTo(200 - LEADER_GAP * 1000);
        expect(leader.to).toBeCloseTo(200 - LEADER_REACH * 1000);
    });

    it('runs out to the right for an ingredient right of the scone', () => {
        const leader = leaderFor(800, 500, 1000);

        expect(leader.side).toBe('right');
        expect(leader.from).toBeCloseTo(800 + LEADER_GAP * 1000);
        expect(leader.to).toBeCloseTo(800 + LEADER_REACH * 1000);
    });

    it('starts clear of the ingredient and ends further out, so the name never covers it', () => {
        const left = leaderFor(200, 500, 1000);
        const right = leaderFor(800, 500, 1000);

        expect(left.to).toBeLessThan(left.from);
        expect(left.from).toBeLessThan(200);
        expect(right.to).toBeGreaterThan(right.from);
        expect(right.from).toBeGreaterThan(800);
    });

    it('shortens so a name near the edge of the screen stays on it', () => {
        const left = leaderFor(250, 500, 1000, { left: 80, right: 1400, name: 100 });
        const right = leaderFor(850, 500, 1000, { left: -400, right: 1030, name: 100 });

        expect(left.to - 100 - NAME_GAP).toBeCloseTo(80);
        expect(left.to).toBeLessThan(left.from);
        expect(right.to + 100 + NAME_GAP).toBeCloseTo(1030);
        expect(right.to).toBeGreaterThan(right.from);
    });

    it('keeps its full length where there is room', () => {
        expect(leaderFor(200, 500, 1000, { left: -400, right: 1400, name: 100 })).toEqual(leaderFor(200, 500, 1000));
    });

    it('shrinks to nothing rather than turn back over the ingredient', () => {
        const cramped = leaderFor(100, 500, 1000, { left: 0, right: 300, name: 200 });

        expect(cramped.to).toBe(cramped.from);
    });

    it("goes on the scone's side when the name would leave the screen even with no leader", () => {
        const pressedLeft = leaderFor(100, 500, 1000, { left: 0, right: 1000, name: 200 });
        const pressedRight = leaderFor(900, 500, 1000, { left: 0, right: 1000, name: 200 });

        expect(pressedLeft.side).toBe('right');
        expect(pressedLeft.to).toBeGreaterThan(pressedLeft.from);
        expect(pressedRight.side).toBe('left');
        expect(pressedRight.to).toBeLessThan(pressedRight.from);
    });

    it('keeps its length in proportion as the canvas shrinks', () => {
        const wide = leaderFor(800, 500, 1000);
        const narrow = leaderFor(400, 250, 500);

        expect(narrow.to - narrow.from).toBeCloseTo((wide.to - wide.from) / 2);
    });
});

describe('the labels fading in', () => {
    it('stay hidden while the ingredients are still coming out', () => {
        expect(labelOpacity(0)).toBe(0);
        expect(labelOpacity(0.5)).toBe(0);
    });

    it('show fully once the ingredients are all in place', () => {
        expect(labelOpacity(1)).toBe(1);
    });

    it('fade in between, never past fully shown', () => {
        expect(labelOpacity(0.925)).toBeCloseTo(0.5);
        expect(labelOpacity(1.5)).toBe(1);
    });
});
