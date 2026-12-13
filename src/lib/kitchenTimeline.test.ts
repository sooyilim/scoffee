import { describe, expect, it } from 'vitest';
import { BOWL_CENTRE, BOWL_SLIDE, clipsToShow, FILM, MAKING_LENGTH_VH, MAKING_SECTION_VH, MAKING_SEGMENTS, MAKING_START_VH, MAKING_STRETCHES, MIX_COPY_FROM_SLIDE, MIXER_FROM_SLIDE, makingFrame, makingProgress, mixingShotPose, ovenFrame, placeFilm } from './kitchenTimeline';

describe('MAKING_STRETCHES', () => {
    it('lays the stretches end to end over the whole scroll', () => {
        expect(MAKING_LENGTH_VH).toBe(MAKING_SEGMENTS.reduce((sum, [, vh]) => sum + vh, 0));
        expect(MAKING_STRETCHES.holdStart[0]).toBe(0);
        expect(MAKING_STRETCHES.pour[0]).toBe(MAKING_STRETCHES.holdStart[1]);
        expect(MAKING_STRETCHES.loopHold[1]).toBeCloseTo(1);
    });
});

describe('makingProgress', () => {
    const SCREEN = 900;
    const start = (MAKING_START_VH / 100) * SCREEN;
    const length = (MAKING_LENGTH_VH / 100) * SCREEN;

    it('waits while the kitchen has only just come up over the book', () => {
        expect(makingProgress(SCREEN, SCREEN)).toBe(0);
        expect(makingProgress(start, SCREEN)).toBe(0);
    });

    it('is already under way before the kitchen fills the screen', () => {
        expect(makingProgress(SCREEN * 0.5, SCREEN)).toBeGreaterThan(MAKING_STRETCHES.holdStart[1]);
    });

    it('reaches the end after the whole length of the kitchen has been scrolled past the start', () => {
        expect(makingProgress(start - length / 2, SCREEN)).toBeCloseTo(0.5);
        expect(makingProgress(start - length, SCREEN)).toBe(1);
        expect(makingProgress(start - length * 2, SCREEN)).toBe(1);
    });

    it('keeps the stage stuck to the screen until the end', () => {
        // The stage stays stuck while the section's foot is still at or below the foot of the screen.
        const topAtEnd = start - length;
        const footAtEnd = topAtEnd + (MAKING_SECTION_VH / 100) * SCREEN;

        expect(footAtEnd).toBeCloseTo(SCREEN);
    });
});

describe('makingFrame', () => {
    it('opens on the first frame of the pour, with its words and the hint', () => {
        expect(makingFrame(0)).toEqual({ pour: 0, slide: 0, mixer: null, mix: null, looping: false, copy: 'pour', hint: true });
    });

    it('plays the pour across its stretch, then lets the words go as the bowl starts to glide', () => {
        const [start, end] = MAKING_STRETCHES.pour;

        expect(makingFrame((start + end) / 2).pour).toBeCloseTo(0.5);
        expect(makingFrame(MAKING_STRETCHES.slide[0] + 0.001).copy).toBeNull();
    });

    it('starts the mixer down and brings the mixing words in while the bowl is still gliding, with no empty bowl between', () => {
        const [start, end] = MAKING_STRETCHES.slide;
        const at = (share: number) => makingFrame(start + (end - start) * share);

        expect(at(MIXER_FROM_SLIDE - 0.05).mixer).toBeNull();
        expect(at(MIX_COPY_FROM_SLIDE - 0.05).copy).toBeNull();

        const frame = at(MIX_COPY_FROM_SLIDE + 0.05);

        expect(frame.slide).toBeLessThan(1);
        expect(frame.mixer).toBeGreaterThan(0);
        expect(frame.copy).toBe('mix');
    });

    it('has the mixer all the way down by the end of its stretch', () => {
        expect(makingFrame(MAKING_STRETCHES.mixerIn[1] - 0.0001).mixer).toBeCloseTo(1);
    });

    it('hands over from the pour to the mixing on the same frame', () => {
        const frame = makingFrame(MAKING_STRETCHES.mix[0]);

        expect(frame.pour).toBeNull();
        expect(frame.mixer).toBeNull();
        expect(frame.mix).toBe(0);
    });

    it('lets the mixer turn on its own once the mixing is done', () => {
        const frame = makingFrame(1);

        expect(frame.mix).toBeNull();
        expect(frame.looping).toBe(true);
        expect(frame.copy).toBe('mix');
        expect(frame.hint).toBe(false);
    });
});

describe('mixingShotPose', () => {
    it('leaves the mixing shot where it is once the bowl has glided all the way', () => {
        const pose = mixingShotPose(1);

        expect(pose.scale).toBe(1);
        expect(pose.x).toBeCloseTo(0);
        expect(pose.y).toBeCloseTo(0);
    });

    it('keeps the mixing shot\'s bowl over the gliding bowl', () => {
        const mixingBowl = { x: BOWL_CENTRE.x * BOWL_SLIDE.scale + BOWL_SLIDE.x, y: BOWL_CENTRE.y * BOWL_SLIDE.scale + BOWL_SLIDE.y };

        for (const slide of [0, 0.4, 0.75]) {
            const pose = mixingShotPose(slide);
            const grown = 1 + (BOWL_SLIDE.scale - 1) * slide;

            expect(mixingBowl.x * pose.scale + pose.x).toBeCloseTo(BOWL_CENTRE.x * grown + BOWL_SLIDE.x * slide);
            expect(mixingBowl.y * pose.scale + pose.y).toBeCloseTo(BOWL_CENTRE.y * grown + BOWL_SLIDE.y * slide);
        }
    });
});

describe('placeFilm', () => {
    it('shows the whole film on a wide screen at three quarters of the most that fits, centred', () => {
        expect(placeFilm({ width: 1440, height: 900 }, 0, false)).toEqual({ scale: 0.84375, x: 180, y: 146.25 });
    });

    it('keeps the bowl in the middle of a phone as it glides across', () => {
        const screen = { width: 390, height: 844 };

        for (const slide of [0, 1]) {
            const { scale, x } = placeFilm(screen, slide, true);
            const bowlX = slide === 0 ? BOWL_CENTRE.x : BOWL_CENTRE.x * BOWL_SLIDE.scale + BOWL_SLIDE.x;

            expect(x + bowlX * scale).toBeCloseTo(screen.width / 2);
        }
    });

    it('shows less than the whole film on a phone', () => {
        expect(placeFilm({ width: 390, height: 844 }, 0, true).scale * FILM.width).toBeGreaterThan(390);
    });
});

describe('ovenFrame', () => {
    it('shows the oven zoomed in and dim as it first comes into view', () => {
        expect(ovenFrame(0.2, 0)).toEqual({ zoom: 1, lamp: 0.55, bake: 0 });
    });

    it('zooms the oven out as the panel comes up, and back in if the page scrolls back', () => {
        expect(ovenFrame(0.6, 0).zoom).toBeLessThan(ovenFrame(0.4, 0).zoom);
        expect(ovenFrame(0.4, 0).zoom).toBeGreaterThan(0);
    });

    it('fits the oven to its panel and lights it by the time the panel holds still', () => {
        expect(ovenFrame(1, 0)).toMatchObject({ zoom: 0, lamp: 1 });
    });

    it('bakes from cut dough to golden while the panel holds', () => {
        expect(ovenFrame(1, 0.5).bake).toBeCloseTo(0.5);
        expect(ovenFrame(1, 1).bake).toBe(1);
    });
});

describe('clipsToShow', () => {
    const ready = () => true;
    const notReady = () => false;

    it('keeps the clip going away up until the one coming in is ready', () => {
        expect(clipsToShow(new Set(['mix']), new Set(['loop']), notReady)).toEqual(new Set(['loop']));
    });

    it('shows the clip coming in over the one going away for a frame, then lets the old one go', () => {
        const swapping = clipsToShow(new Set(['mix']), new Set(['loop']), ready);

        expect(swapping).toEqual(new Set(['mix', 'loop']));
        expect(clipsToShow(new Set(['mix']), swapping, ready)).toEqual(new Set(['mix']));
    });

    it('keeps showing a wanted clip while it seeks again', () => {
        expect(clipsToShow(new Set(['mix']), new Set(['mix']), notReady)).toEqual(new Set(['mix']));
    });

    it('swaps two clips for one without a gap', () => {
        const swapping = clipsToShow(new Set(['mix']), new Set(['pour', 'mixer']), ready);

        expect(swapping).toEqual(new Set(['mix', 'pour', 'mixer']));
        expect(clipsToShow(new Set(['mix']), swapping, ready)).toEqual(new Set(['mix']));
    });
});
