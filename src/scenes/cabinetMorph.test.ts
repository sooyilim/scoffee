import { describe, expect, it } from 'vitest';
import { FLAVOURS } from '../config/flavours';
import { PANORAMA } from '../config/scenes';
import { directionOf, morphLook, morphMesh, pickAt, stillPointAt, type Direction } from './cabinetMorph';
import { clampView, directionAt } from './panoramaCamera';

/**
 * Points of the still (pixels of 1672 x 941) and where the curves that pasted
 * its shelves into pano_v18_4x.png put them: labels on both shelves, the
 * marble top and the counter behind it, and the mesh's margin beyond.
 */
const PASTED: readonly { name: string; still: [number, number]; yaw: number; pitch: number }[] = [
    { name: 'Classic label', still: [139, 518], yaw: 29.987, pitch: -40.823 },
    { name: 'Earl Grey label', still: [930, 518], yaw: 82.831, pitch: -41.233 },
    { name: 'Lemon Coffee label', still: [1549, 518], yaw: 119.529, pitch: -37.506 },
    { name: 'bottom shelf', still: [836, 600], yaw: 76.901, pitch: -47.111 },
    { name: 'bottom-shelf labels', still: [836, 765], yaw: 76.901, pitch: -58.349 },
    { name: 'marble edge', still: [836, 240], yaw: 76.901, pitch: -22.646 },
    { name: 'collapsed marble top', still: [836, 208], yaw: 76.901, pitch: -13.049 },
    { name: 'counter behind', still: [836, 100], yaw: 76.901, pitch: 0.656 },
    { name: 'margin, top left', still: [-200, -150], yaw: 5.296, pitch: 19.062 },
    { name: 'margin, bottom right', still: [1900, 1100], yaw: 138.523, pitch: -72.049 },
];

/** Screens of each shape the overview is seen on, as width / height. */
const SCREENS = { phone: 390 / 844, tablet: 768 / 1024, square: 1, laptop: 1440 / 900, widescreen: 16 / 9, ultrawide: 21 / 9, superwide: 32 / 9 };

/** A unit vector towards a direction, for measuring the angle between two. */
function unit({ yaw, pitch }: Direction): [number, number, number] {
    const turn = (yaw * Math.PI) / 180;
    const tilt = (pitch * Math.PI) / 180;

    return [Math.cos(tilt) * Math.sin(turn), Math.sin(tilt), Math.cos(tilt) * Math.cos(turn)];
}

describe('the cabinet in the photo', () => {
    it.each(PASTED)('puts the $name where the shelves were pasted into the photo', ({ still, yaw, pitch }) => {
        const direction = directionOf({ u: still[0] / 1672, v: still[1] / 941 });

        expect(direction.yaw).toBeCloseTo(yaw, 2);
        expect(direction.pitch).toBeCloseTo(pitch, 2);
    });

    it('collapses the marble top, a large band of the photo, into a sliver of the still', () => {
        const backEdge = directionOf({ u: 0.5, v: 0.21785 });
        const frontEdge = directionOf({ u: 0.5, v: 0.22529 });

        expect(backEdge.pitch - frontEdge.pitch).toBeGreaterThan(13);
    });

    it('finds the point of the still under any direction near the cabinet, beyond its edges too', () => {
        for (const u of [-0.1, 0, 0.3, 0.5, 0.8, 1, 1.1]) {
            for (const v of [-0.2, 0, 0.1, 0.22, 0.25, 0.3, 0.6, 0.9, 1, 1.05]) {
                const point = stillPointAt(directionOf({ u, v }));

                expect(point.u).toBeCloseTo(u, 6);
                expect(point.v).toBeCloseTo(v, 6);
            }
        }
    });
});

describe('a click in the photo', () => {
    it.each(FLAVOURS.map(({ id, hotspot }) => ({ id, hotspot })))('lands on $id at the middle of its scone', ({ id, hotspot }) => {
        expect(pickAt(directionOf({ u: hotspot.x + hotspot.width / 2, v: hotspot.y + hotspot.height / 2 }))).toBe(id);
    });

    it('lands on the cabinet but no scone on the pastries below them or the marble top', () => {
        expect(pickAt(directionOf({ u: 0.5, v: 0.72 }))).toBeNull();
        expect(pickAt(directionOf({ u: 0.5, v: 0.24 }))).toBeNull();
    });

    it('misses the cabinet on the counter behind it, beside it, and behind the camera', () => {
        expect(pickAt(directionOf({ u: 0.5, v: 0.1 }))).toBeUndefined();
        expect(pickAt(directionOf({ u: 1.1, v: 0.5 }))).toBeUndefined();
        expect(pickAt({ yaw: -100, pitch: -40 })).toBeUndefined();
    });
});

describe('the morph mesh', () => {
    const mesh = morphMesh();
    const corners = mesh.still.length / 2;

    it.each(Object.entries(SCREENS))('covers the whole view of the cabinet at the start of the move on a %s screen', (_, aspect) => {
        const view = clampView(PANORAMA.cabinetView, aspect);
        let lowU = Infinity;
        let highU = -Infinity;
        let lowV = Infinity;
        let highV = -Infinity;

        for (let corner = 0; corner < corners; corner++) {
            lowU = Math.min(lowU, mesh.still[corner * 2]);
            highU = Math.max(highU, mesh.still[corner * 2]);
            lowV = Math.min(lowV, mesh.still[corner * 2 + 1]);
            highV = Math.max(highV, mesh.still[corner * 2 + 1]);
        }

        for (const x of [0, 0.5, 1]) {
            for (const y of [0, 0.5, 1]) {
                const point = stillPointAt(directionAt(view, aspect, { x, y }));

                expect(point.u).toBeGreaterThanOrEqual(lowU);
                expect(point.u).toBeLessThanOrEqual(highU);
                expect(point.v).toBeGreaterThanOrEqual(lowV);
                expect(point.v).toBeLessThanOrEqual(highV);
            }
        }
    });

    it.each(Object.entries(SCREENS))('keeps every corner in front of the camera at the cabinet on a %s screen', (_, aspect) => {
        const forward = unit(clampView(PANORAMA.cabinetView, aspect));

        for (let corner = 0; corner < corners; corner++) {
            const towards = unit({ yaw: mesh.angles[corner * 2], pitch: mesh.angles[corner * 2 + 1] });

            expect(towards[0] * forward[0] + towards[1] * forward[1] + towards[2] * forward[2]).toBeGreaterThan(0.05);
        }
    });

    it('joins its corners into whole triangles', () => {
        expect(mesh.index.length % 3).toBe(0);
        expect(Math.max(...mesh.index)).toBe(corners - 1);
    });
});

describe('how the move looks', () => {
    it('starts as the photo alone', () => {
        expect(morphLook(0)).toEqual({ blend: 0, photo: 1, margin: 1 });
    });

    it('ends as the still alone, with nothing of the photo left round it', () => {
        expect(morphLook(1)).toEqual({ blend: 1, photo: 0, margin: 0 });
    });

    it('is partway through every change in the middle', () => {
        const middle = morphLook(0.5);

        expect(middle.blend).toBeGreaterThan(0);
        expect(middle.blend).toBeLessThan(1);
        expect(middle.photo).toBeGreaterThan(0);
        expect(middle.margin).toBeLessThan(1);
    });
});
