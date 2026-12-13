import { describe, expect, it } from 'vitest';
import { SCONE_ROUNDNESS, placeIngredient, type DragZone, type Point } from './ingredientDrag';

/** About the Classic apart: a frame a little wider than tall, the scone's halves 82 × 92 mm. */
const ZONE: DragZone = { frame: { min: { x: -0.11, y: -0.075 }, max: { x: 0.1, y: 0.075 } }, scone: { x: 0.041, y: 0.046 } };
const HALF: Point = { x: 0.015, y: 0.015 };

/** Below 1 where an ingredient this big would overlap the scone. */
function sconeReach({ x, y }: Point, half = HALF): number {
    return Math.abs(x / (ZONE.scone.x + half.x)) ** SCONE_ROUNDNESS + Math.abs(y / (ZONE.scone.y + half.y)) ** SCONE_ROUNDNESS;
}

describe('putting an ingredient down', () => {
    it('stays where it is dropped, in open space beside the scone', () => {
        expect(placeIngredient({ x: -0.08, y: 0.02 }, HALF, ZONE)).toEqual({ x: -0.08, y: 0.02 });
    });

    it('stays wholly inside the frame, however far it is dragged', () => {
        const placed = placeIngredient({ x: -0.5, y: 0.5 }, HALF, ZONE);

        expect(placed.x).toBeCloseTo(ZONE.frame.min.x + HALF.x);
        expect(placed.y).toBeCloseTo(ZONE.frame.max.y - HALF.y);
    });

    it('is pushed straight out from the middle when dropped on the scone, with no way it came', () => {
        const placed = placeIngredient({ x: 0.02, y: 0.01 }, HALF, ZONE);

        expect(sconeReach(placed)).toBeCloseTo(1, 6);
        expect(placed.y / placed.x).toBeCloseTo(0.5, 6);
    });

    it('slides out to the side where the frame leaves no room above the scone', () => {
        const placed = placeIngredient({ x: 0.005, y: 0.07 }, HALF, ZONE);

        expect(placed.y).toBeCloseTo(ZONE.frame.max.y - HALF.y);
        expect(placed.x).toBeGreaterThan(0);
        expect(sconeReach(placed)).toBeGreaterThanOrEqual(1 - 1e-9);
    });

    it('goes out to the right when dropped dead on the middle', () => {
        const placed = placeIngredient({ x: 0, y: 0 }, HALF, ZONE);

        expect(placed.x).toBeGreaterThan(ZONE.scone.x);
        expect(sconeReach(placed)).toBeGreaterThanOrEqual(1 - 1e-9);
    });

    it('never overlaps the scone or leaves the frame, wherever it is dropped', () => {
        for (let x = -0.15; x <= 0.15; x += 0.005) {
            for (let y = -0.1; y <= 0.1; y += 0.005) {
                for (const from of [undefined, { x: -0.09, y: 0.03 }, { x: 0.08, y: -0.05 }]) {
                    const placed = placeIngredient({ x, y }, HALF, ZONE, from);

                    expect(sconeReach(placed)).toBeGreaterThanOrEqual(1 - 1e-9);
                    expect(placed.x).toBeGreaterThanOrEqual(ZONE.frame.min.x + HALF.x - 1e-12);
                    expect(placed.x).toBeLessThanOrEqual(ZONE.frame.max.x - HALF.x + 1e-12);
                    expect(placed.y).toBeGreaterThanOrEqual(ZONE.frame.min.y + HALF.y - 1e-12);
                    expect(placed.y).toBeLessThanOrEqual(ZONE.frame.max.y - HALF.y + 1e-12);
                }
            }
        }
    });
});

describe('dragging an ingredient onto the scone', () => {
    const clearX = ZONE.scone.x + HALF.x;

    it('stops it at the edge, on the side it came from', () => {
        const placed = placeIngredient({ x: 0, y: 0 }, HALF, ZONE, { x: 0.09, y: 0 });

        expect(placed.x).toBeCloseTo(clearX, 3);
        expect(placed.y).toBeCloseTo(0, 3);
    });

    it('does not carry it through to the far side when the point crosses the middle', () => {
        const placed = placeIngredient({ x: 0.01, y: 0 }, HALF, ZONE, { x: -0.09, y: 0.01 });

        expect(placed.x).toBeLessThan(0);
    });

    it('slides it round the edge towards the point', () => {
        const target = { x: 0.02, y: 0.04 };
        const placed = placeIngredient(target, HALF, ZONE, { x: clearX, y: 0 });
        const straightOut = placeIngredient(target, HALF, ZONE);

        expect(sconeReach(placed)).toBeCloseTo(1, 3);
        expect(placed.x).toBeCloseTo(straightOut.x, 2);
        expect(placed.y).toBeCloseTo(straightOut.y, 2);
    });

    it('lets it follow once the point is clear of the scone again, even on the far side', () => {
        expect(placeIngredient({ x: 0.08, y: 0 }, HALF, ZONE, { x: -0.09, y: 0 })).toEqual({ x: 0.08, y: 0 });
    });
});
