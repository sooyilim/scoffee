import { describe, expect, it } from 'vitest';
import { PANORAMA } from '../config/scenes';
import { TIMINGS } from '../config/timings';
import { clampView, degreesPerPixel, directionAt, dragView, glide, nearestYaw, pointerSpeed, turnDuration, verticalFov } from './panoramaCamera';

const WIDESCREEN = 16 / 9;
const PHONE = 390 / 844;

describe('field of view', () => {
    it('sees 58.7° from top to bottom on a 16:9 screen at the widest, which is 90° across', () => {
        expect(verticalFov(WIDESCREEN, 1)).toBeCloseTo(58.72, 2);
    });

    it('holds a portrait phone to 80° from top to bottom, however narrow the screen', () => {
        expect(verticalFov(PHONE, 1)).toBeCloseTo(80, 6);
    });

    it('narrows the view to 31.4° on a 16:9 screen when zoomed in twice', () => {
        expect(verticalFov(WIDESCREEN, 2)).toBeCloseTo(31.42, 2);
    });
});

describe('look limits', () => {
    it('stops looking up once the top edge of the view reaches 60°', () => {
        expect(clampView({ yaw: 0, pitch: 89, zoom: 1 }, WIDESCREEN).pitch).toBeCloseTo(30.64, 2);
    });

    it('stops looking down once the bottom edge of the view reaches -60°', () => {
        expect(clampView({ yaw: 0, pitch: -89, zoom: 1 }, WIDESCREEN).pitch).toBeCloseTo(-30.64, 2);
    });

    it('lets the visitor look further up when zoomed in, because the view is shorter', () => {
        expect(clampView({ yaw: 0, pitch: 89, zoom: 2 }, WIDESCREEN).pitch).toBeCloseTo(44.29, 2);
    });

    it('keeps the zoom between the widest view and the closest', () => {
        expect(clampView({ yaw: 0, pitch: 0, zoom: 0.5 }, WIDESCREEN).zoom).toBe(1);
        expect(clampView({ yaw: 0, pitch: 0, zoom: 5 }, WIDESCREEN).zoom).toBe(PANORAMA.maxZoom);
    });

    it('leaves a view inside the limits as it is', () => {
        expect(clampView({ yaw: 20, pitch: -6, zoom: 1.5 }, WIDESCREEN)).toEqual({ yaw: 20, pitch: -6, zoom: 1.5 });
    });
});

describe('turning', () => {
    it('brings the yaw back within one turn', () => {
        expect(clampView({ yaw: 370, pitch: 0, zoom: 1 }, WIDESCREEN).yaw).toBeCloseTo(10, 6);
        expect(clampView({ yaw: -190, pitch: 0, zoom: 1 }, WIDESCREEN).yaw).toBeCloseTo(170, 6);
    });

    it('takes the short way round across the back of the photo', () => {
        expect(nearestYaw(170, -170)).toBe(190);
        expect(nearestYaw(-170, 170)).toBe(-190);
    });

    it('turns straight to a yaw that is already close', () => {
        expect(nearestYaw(20, 75)).toBe(75);
    });
});

describe('turning back to the cabinet', () => {
    it('takes the full return time for a half turn', () => {
        expect(turnDuration({ yaw: -105, pitch: 0, zoom: 1 }, { yaw: 75, pitch: -30, zoom: 1 })).toBe(TIMINGS.panoramaReturn);
    });

    it('takes a quarter of it to settle on a cabinet that is nearly in view', () => {
        expect(turnDuration({ yaw: 70, pitch: -28, zoom: 1 }, { yaw: 75, pitch: -30, zoom: 1 })).toBeCloseTo(TIMINGS.panoramaReturn / 4, 6);
    });

    it('counts zooming back out from twice as close as a third of a full turn', () => {
        expect(turnDuration({ yaw: 75, pitch: -30, zoom: 2 }, { yaw: 75, pitch: -30, zoom: 1 })).toBeCloseTo(TIMINGS.panoramaReturn / 3, 6);
    });
});

describe('the point under the pointer', () => {
    it('is where the camera faces in the middle of the screen', () => {
        const direction = directionAt({ yaw: 75, pitch: -30, zoom: 1 }, WIDESCREEN, { x: 0.5, y: 0.5 });

        expect(direction.yaw).toBeCloseTo(75, 6);
        expect(direction.pitch).toBeCloseTo(-30, 6);
    });

    it('is 45° to the right at the right edge, and 29.4° up at the top edge, of a 16:9 screen facing the horizon', () => {
        expect(directionAt({ yaw: 0, pitch: 0, zoom: 1 }, WIDESCREEN, { x: 1, y: 0.5 }).yaw).toBeCloseTo(45, 6);
        expect(directionAt({ yaw: 0, pitch: 0, zoom: 1 }, WIDESCREEN, { x: 0.5, y: 0 }).pitch).toBeCloseTo(29.36, 2);
    });

    it('turns and tilts the corners with the camera: looking 30° down, the top-left corner of a 16:9 screen is 41.1° left, just under the horizon', () => {
        const direction = directionAt({ yaw: 75, pitch: -30, zoom: 1 }, WIDESCREEN, { x: 0, y: 0 });

        expect(direction.yaw).toBeCloseTo(75 - 41.08, 2);
        expect(direction.pitch).toBeCloseTo(-0.48, 2);
    });

    it('comes closer to the middle when zoomed in', () => {
        expect(directionAt({ yaw: 0, pitch: 0, zoom: 2 }, WIDESCREEN, { x: 1, y: 0.5 }).yaw).toBeCloseTo(26.57, 2);
    });

    it('keeps the yaw within one turn across the back of the photo', () => {
        expect(directionAt({ yaw: 170, pitch: 0, zoom: 1 }, WIDESCREEN, { x: 1, y: 0.5 }).yaw).toBeCloseTo(-145, 6);
    });
});

describe('dragging', () => {
    it('turns the camera left and tilts it up when the photo is dragged right and down, so the photo follows the pointer', () => {
        expect(dragView({ yaw: 30, pitch: 0, zoom: 1.5 }, 100, 50, 0.1)).toEqual({ yaw: 20, pitch: 5, zoom: 1.5 });
    });

    it('turns 0.0716° per pixel on a 900 px tall 16:9 screen at the widest', () => {
        expect(degreesPerPixel(WIDESCREEN, 1, 900)).toBeCloseTo(0.0716, 4);
    });
});

describe('flicks', () => {
    it('measures how fast the pointer moved in the moments before it let go', () => {
        const samples = [
            { time: 1000, x: 0, y: 20 },
            { time: 1050, x: 50, y: 20 },
            { time: 1100, x: 100, y: 20 },
        ];

        expect(pointerSpeed(samples, 1100)).toEqual({ x: 1000, y: 0 });
    });

    it('gives a flick no speed when the pointer came to rest before letting go', () => {
        const samples = [70, 80, 90, 100].map((offset) => ({ time: 1000 + offset, x: offset * 5, y: 0 }));

        expect(pointerSpeed(samples, 1170)).toEqual({ x: 0, y: 0 });
    });

    it('carries a flick the same distance at 30 and at 120 frames a second', () => {
        const travelled = (framesPerSecond: number): number => {
            let speed = 100;
            let distance = 0;

            for (let frame = 0; frame < framesPerSecond; frame++) {
                const step = glide(speed, 1 / framesPerSecond);

                distance += step.distance;
                speed = step.speed;
            }

            return distance;
        };

        expect(travelled(30)).toBeCloseTo(travelled(120), 6);
    });

    it('keeps turning the way the flick went, more slowly each frame', () => {
        const first = glide(-100, 1 / 60);
        const second = glide(first.speed, 1 / 60);

        expect(first.distance).toBeLessThan(0);
        expect(second.distance).toBeLessThan(0);
        expect(Math.abs(second.distance)).toBeLessThan(Math.abs(first.distance));
    });
});
