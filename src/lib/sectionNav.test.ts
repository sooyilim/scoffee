import { describe, expect, it } from 'vitest';
import { currentSection } from './sectionNav';

const LINKED = new Set(['about', 'story', 'menu', 'visit']);
const PROBE = 400;

/** The home page's sections in order, with the tops given; the rest sit far below the screen. */
function page(tops: Partial<Record<string, number>>) {
    return ['', 'about', 'story', 'oven', 'menu', 'order', 'visit'].map((id) => ({ id, top: tops[id] ?? 5000 }));
}

describe('currentSection', () => {
    it('shows nothing over the hero', () => {
        expect(currentSection(page({ '': 0, about: 700 }), PROBE, LINKED)).toBeNull();
    });

    it('shows the about book once its top passes the line', () => {
        expect(currentSection(page({ '': -900, about: 380 }), PROBE, LINKED)).toBe('about');
    });

    it('moves on to the kitchen as it slides up over the book, which is still held at the top', () => {
        expect(currentSection(page({ about: 0, story: 600 }), PROBE, LINKED)).toBe('about');
        expect(currentSection(page({ about: 0, story: 350 }), PROBE, LINKED)).toBe('story');
    });

    it('keeps the kitchen through the oven, and the flavours through ordering, which have no links of their own', () => {
        expect(currentSection(page({ about: -2000, story: -1500, oven: 100 }), PROBE, LINKED)).toBe('story');
        expect(currentSection(page({ about: -6000, story: -5000, oven: -3000, menu: -800, order: 200 }), PROBE, LINKED)).toBe('menu');
    });

    it('shows the last linked section at the very end of the page, even when its top never reaches the line', () => {
        const end = page({ about: -9000, story: -8000, oven: -6000, menu: -3000, order: -1200, visit: 520 });

        expect(currentSection(end, PROBE, LINKED)).toBe('menu');
        expect(currentSection(end, PROBE, LINKED, true)).toBe('visit');
    });
});
