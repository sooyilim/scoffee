import { describe, expect, it } from 'vitest';
import { KEY_TURN_STEP, TURN_LIMIT, dragTurn, easeInOut, isAtRest, keyTurn, layerProgress, stepSpring } from './sconeTurn';

describe('dragging the scone round', () => {
    it('turns almost one to one near the front: 20 px is about 5°', () => {
        expect(dragTurn(0, 20)).toBeCloseTo(4.95, 2);
    });

    it('turns the front to the right for a drag to the right, and to the left for a drag to the left', () => {
        expect(dragTurn(0, 60)).toBeGreaterThan(0);
        expect(dragTurn(0, -60)).toBeLessThan(0);
    });

    it('never turns past the limit, however far the drag goes', () => {
        expect(dragTurn(0, 5000)).toBeLessThanOrEqual(TURN_LIMIT);
        expect(dragTurn(0, -5000)).toBeGreaterThanOrEqual(-TURN_LIMIT);
        expect(dragTurn(0, 5000)).toBeGreaterThan(TURN_LIMIT * 0.99);
    });

    it('picks up a second drag where the first let go, as if it were one long drag', () => {
        expect(dragTurn(dragTurn(0, 90), 70)).toBeCloseTo(dragTurn(0, 160), 6);
    });
});

describe('the arrow keys', () => {
    it('turn one step per press', () => {
        expect(keyTurn(0, 1)).toBe(KEY_TURN_STEP);
        expect(keyTurn(0, -1)).toBe(-KEY_TURN_STEP);
    });

    it('stop at the limit', () => {
        expect(keyTurn(keyTurn(keyTurn(0, 1), 1), 1)).toBe(TURN_LIMIT);
    });
});

describe('easing back to the front', () => {
    it('moves towards the front without swinging past it', () => {
        let spring = { value: 30, velocity: 0 };

        for (let frame = 0; frame < 120; frame += 1) {
            spring = stepSpring(spring, 0, 1 / 60);
            expect(spring.value).toBeGreaterThanOrEqual(0);
        }
    });

    it('has settled a second and a half after it was let go', () => {
        const spring = stepSpring({ value: 30, velocity: 0 }, 0, 1.5);

        expect(isAtRest(spring, 0)).toBe(true);
    });

    it('lands in the same place whether the frames are fast or slow', () => {
        let fast = { value: 30, velocity: 0 };

        for (let frame = 0; frame < 30; frame += 1) {
            fast = stepSpring(fast, 0, 1 / 60);
        }

        expect(stepSpring({ value: 30, velocity: 0 }, 0, 0.5).value).toBeCloseTo(fast.value, 6);
    });

    it('is not at rest while it is still on its way', () => {
        expect(isAtRest(stepSpring({ value: 30, velocity: 0 }, 0, 0.2), 0)).toBe(false);
    });
});

describe('sharing out the split', () => {
    const STAGGER = 0.08 / 1.4;

    it('starts the top layer first and the bottom layer last', () => {
        expect(layerProgress(0.05, 0, 3, STAGGER)).toBeGreaterThan(0);
        expect(layerProgress(0.05, 2, 3, STAGGER)).toBe(0);
    });

    it('brings every layer fully apart at the end, and back together at the start', () => {
        for (const index of [0, 1, 2]) {
            expect(layerProgress(1, index, 3, STAGGER)).toBe(1);
            expect(layerProgress(0, index, 3, STAGGER)).toBe(0);
        }
    });

    it('eases from rest to rest', () => {
        expect(easeInOut(0)).toBe(0);
        expect(easeInOut(0.5)).toBeCloseTo(0.5, 6);
        expect(easeInOut(1)).toBe(1);
        expect(easeInOut(0.1)).toBeLessThan(0.1);
    });
});
