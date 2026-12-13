import { describe, expect, it } from 'vitest';
import { containRect, coverRect } from './coverRect';

const WIDE_STILL = { width: 1600, height: 900 };

describe('coverRect', () => {
    it('fills a viewport of the same shape exactly', () => {
        expect(coverRect(WIDE_STILL, { width: 800, height: 450 })).toEqual({ left: 0, top: 0, width: 800, height: 450 });
    });

    it('crops the sides of a wide still on a portrait screen, centred by default', () => {
        expect(coverRect(WIDE_STILL, { width: 400, height: 900 })).toEqual({ left: -600, top: 0, width: 1600, height: 900 });
    });

    it('crops the top and bottom on a screen wider than the still', () => {
        expect(coverRect(WIDE_STILL, { width: 1600, height: 600 })).toEqual({ left: 0, top: -150, width: 1600, height: 900 });
    });

    it('places the focus point like object-position, keeping it in view', () => {
        const rect = coverRect(WIDE_STILL, { width: 400, height: 900 }, { x: 0.25, y: 0.5 });

        expect(rect).toEqual({ left: -300, top: 0, width: 1600, height: 900 });
        // The point a quarter of the way across the still sits a quarter of the way across the screen.
        expect(rect.left + rect.width * 0.25).toBe(400 * 0.25);
    });

    it('keeps the still covering the screen when the focus point is outside the image', () => {
        const clampedToStart = coverRect(WIDE_STILL, { width: 400, height: 900 }, { x: -1, y: 2 });

        expect(clampedToStart.left).toBeCloseTo(0);
        expect(clampedToStart.top).toBeCloseTo(0);
        expect(coverRect(WIDE_STILL, { width: 400, height: 900 }, { x: 3, y: 0.5 })).toEqual({ left: -1200, top: 0, width: 1600, height: 900 });
    });
});

describe('containRect', () => {
    it('fits a wide still to the width of a portrait screen and centres it vertically', () => {
        expect(containRect(WIDE_STILL, { width: 400, height: 900 })).toEqual({ left: 0, top: 337.5, width: 400, height: 225 });
    });

    it('fits to the height of a screen wider than the still and centres it horizontally', () => {
        expect(containRect(WIDE_STILL, { width: 1600, height: 450 })).toEqual({ left: 400, top: 0, width: 800, height: 450 });
    });
});
