import { describe, expect, it } from 'vitest';
import { FLAVOURS, getFlavour } from '../config/flavours';
import { centreOf, scaleAbout, stageLayout, zoomTowards } from './layout';

const TARGET_MIN = 44;

describe('stageLayout', () => {
    it('fills a 16:9 desktop with the cabinet', () => {
        const layout = stageLayout({ width: 1920, height: 1080 });

        expect(layout.cabinetFit).toBe('cover');
        expect(layout.shelfTop).toBeNull();
    });

    it('fits the cabinet on a 16:10 desktop, where filling the screen would crop Classic and Lemon Coffee', () => {
        const layout = stageLayout({ width: 1440, height: 900 });

        expect(layout.cabinetFit).toBe('contain');
        expect(layout.cabinet.left).toBe(0);
        expect(layout.cabinet.width).toBe(1440);
        expect(layout.shelfTop).toBeNull();
    });

    it('fits the cabinet to the width of a phone, with the shelf of chips under it', () => {
        const layout = stageLayout({ width: 390, height: 844 });

        expect(layout.cabinetFit).toBe('contain');
        expect(layout.cabinet.width).toBe(390);
        expect(layout.shelfTop).toBeGreaterThan(layout.cabinet.top + layout.cabinet.height);
    });

    it.each([
        { name: 'phone', width: 390, height: 844 },
        { name: 'tablet', width: 768, height: 1024 },
        { name: '16:10 desktop', width: 1440, height: 900 },
        { name: 'ultrawide', width: 2560, height: 1080 },
    ])('keeps every scone on screen on a $name', ({ width, height }) => {
        const { cabinet } = stageLayout({ width, height });

        for (const { hotspot } of FLAVOURS) {
            expect(cabinet.left + hotspot.x * cabinet.width).toBeGreaterThanOrEqual(0);
            expect(cabinet.left + (hotspot.x + hotspot.width) * cabinet.width).toBeLessThanOrEqual(width);
        }
    });

    it('places a still on a phone so the hotspot boxes come close to the 44 px minimum the buttons enforce', () => {
        const { cabinet } = stageLayout({ width: 390, height: 844 });
        const { hotspot } = getFlavour('classic');

        expect(hotspot.width * cabinet.width).toBeGreaterThan(TARGET_MIN - 2);
    });
});

describe('camera moves', () => {
    it('keeps the point it scales about fixed on screen', () => {
        const point = { x: 300, y: 200 };
        const camera = scaleAbout(point, 2.5);

        expect(camera.x + point.x * camera.scale).toBeCloseTo(point.x);
        expect(camera.y + point.y * camera.scale).toBeCloseTo(point.y);
    });

    it('brings the chosen scone to the centre of the screen', () => {
        const layout = stageLayout({ width: 1440, height: 900 });
        const { hotspot } = getFlavour('lemon-coffee');
        const camera = zoomTowards(layout, hotspot);
        const scone = centreOf(layout.cabinet, hotspot);

        expect(camera.x + scone.x * camera.scale).toBeCloseTo(720);
        expect(camera.y + scone.y * camera.scale).toBeCloseTo(450);
        expect(camera.scale).toBeGreaterThan(1);
    });
});
