import { describe, expect, it } from 'vitest';
import { BEND_DEGREES, bendAngles, castShadows, developFilter, PEEL_ZONE, peelLift } from './pageEffects';

describe('castShadows', () => {
    it('casts nothing while the page lies flat on either side', () => {
        for (const share of [0, 1]) {
            const { left, right } = castShadows(share);

            expect(left.strength).toBeCloseTo(0);
            expect(right.strength).toBeCloseTo(0);
        }
    });

    it('darkens the page being uncovered as the page lifts, starting at its outer edge', () => {
        const { left, right } = castShadows(0.25);

        expect(right.strength).toBeGreaterThan(left.strength);
        expect(right.from).toBeCloseTo(Math.cos(Math.PI / 4));
    });

    it('darkens both sides from the spine, reaching furthest, while the page stands upright', () => {
        const { left, right } = castShadows(0.5);

        expect(left.from).toBeCloseTo(0);
        expect(right.from).toBeCloseTo(0);
        expect(left.strength).toBeGreaterThan(0.4);
        expect(right.reach).toBeGreaterThan(castShadows(0.2).right.reach);
    });

    it('moves on to the page being landed on as the page comes down', () => {
        const { left, right } = castShadows(0.85);

        expect(left.strength).toBeGreaterThan(right.strength);
    });
});

describe('peelLift', () => {
    it('lifts a corner more the nearer the pointer is, and not at all outside the zone', () => {
        expect(peelLift(0)).toBeGreaterThan(peelLift(PEEL_ZONE / 2));
        expect(peelLift(PEEL_ZONE / 2)).toBeGreaterThan(0);
        expect(peelLift(PEEL_ZONE)).toBe(0);
    });
});

describe('bendAngles', () => {
    const STRIPS = 10;

    it('keeps the page flat at either end of a turn', () => {
        expect(bendAngles(0, 1, STRIPS).every((angle) => Math.abs(angle) < 1e-9)).toBe(true);
        expect(bendAngles(1, 1, STRIPS).every((angle) => Math.abs(angle - 180) < 1e-9)).toBe(true);
    });

    it('bends the page by the full amount halfway over, its outer edge leading a forward turn', () => {
        const angles = bendAngles(0.5, 1, STRIPS);

        expect(angles.at(-1)! - angles[0]).toBeCloseTo(BEND_DEGREES);
        expect(angles.every((angle, index) => index === 0 || angle > angles[index - 1])).toBe(true);
    });

    it('leads with the outer edge the other way on a turn back', () => {
        const angles = bendAngles(0.5, -1, STRIPS);

        expect(angles.at(-1)!).toBeLessThan(angles[0]);
    });

    it('never folds a strip below either side of the book', () => {
        for (let step = 0; step <= 20; step++) {
            for (const direction of [1, -1] as const) {
                const angles = bendAngles(step / 20, direction, STRIPS);

                expect(Math.min(...angles)).toBeGreaterThanOrEqual(-1e-9);
                expect(Math.max(...angles)).toBeLessThanOrEqual(180 + 1e-9);
            }
        }
    });
});

describe('developFilter', () => {
    it('starts blank and ends on the photo as it is', () => {
        expect(developFilter(0)).toContain('opacity(0.000)');
        expect(developFilter(1)).toBe('opacity(1.000) brightness(1.000) contrast(1.000) saturate(1.000) sepia(0.000) blur(0.00px)');
    });
});
