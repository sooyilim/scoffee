import { describe, expect, it } from 'vitest';
import { coversScreen, doorwayAt, doorwayPath, startingDoorway } from './archDoorway';

const SCREENS = [
    { width: 1440, height: 900, upright: false },
    { width: 2560, height: 1080, upright: false },
    { width: 390, height: 844, upright: true },
];

describe('doorwayAt', () => {
    it.each(SCREENS)('starts as a small doorway inside a $width × $height screen', ({ width, height, upright }) => {
        const screen = { width, height };
        const doorway = doorwayAt(screen, 0, upright);

        expect(doorway).toEqual(startingDoorway(screen, upright));
        expect(doorway.x).toBeGreaterThan(0);
        expect(doorway.y).toBeGreaterThan(0);
        expect(doorway.x + doorway.width).toBeLessThan(width);
        expect(doorway.y + doorway.height).toBeLessThan(height);
    });

    it.each(SCREENS)('covers the whole $width × $height screen at the end, its rounded top included', ({ width, height, upright }) => {
        const screen = { width, height };

        expect(coversScreen(doorwayAt(screen, 0.9, upright), screen)).toBe(false);
        expect(coversScreen(doorwayAt(screen, 1, upright), screen)).toBe(true);
    });

    it('grows round the eye, which stays put', () => {
        const screen = { width: 1440, height: 900 };
        const start = doorwayAt(screen, 0, false);
        const halfway = doorwayAt(screen, 0.5, false);

        expect(halfway.width).toBeGreaterThan(start.width);
        expect(halfway.pivotX).toBe(start.pivotX);
        expect(halfway.pivotY).toBe(start.pivotY);
    });
});

describe('coversScreen', () => {
    it('leaves the top corners uncovered while the half circle still sits inside the screen', () => {
        const screen = { width: 1000, height: 600 };

        expect(coversScreen({ x: -10, y: 0, width: 1020, height: 1530, pivotX: 500, pivotY: 300 }, screen)).toBe(false);
    });
});

describe('doorwayPath', () => {
    it('runs up the left side, over the half circle and down the right side', () => {
        expect(doorwayPath({ x: 10, y: 20, width: 100, height: 150, pivotX: 60, pivotY: 110 })).toBe('M 10.0 170.0 L 10.0 70.0 A 50.0 50.0 0 0 1 110.0 70.0 L 110.0 170.0 Z');
    });
});
