import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS } from '../config/timings';
import {
    WALK_SCROLL_SCREENS,
    autoplayRate,
    clipAt,
    createWalkInput,
    followTarget,
    movedTarget,
    scrollShare,
    scrubWalk,
    wheelPixels,
    type WalkInput,
    type WalkView,
} from './walkScrub';

const PAGE_HEIGHT = 800;

describe('reading the scroll', () => {
    it('takes a wheel in pixels as it is, and converts lines and pages to pixels', () => {
        expect(wheelPixels(120, 0, PAGE_HEIGHT)).toBe(120);
        expect(wheelPixels(3, 1, PAGE_HEIGHT)).toBe(48);
        expect(wheelPixels(1, 2, PAGE_HEIGHT)).toBe(PAGE_HEIGHT);
    });

    it('walks the whole way in WALK_SCROLL_SCREENS screen heights, and back for scrolling up', () => {
        expect(scrollShare(PAGE_HEIGHT * WALK_SCROLL_SCREENS, PAGE_HEIGHT)).toBe(1);
        expect(scrollShare(-PAGE_HEIGHT, PAGE_HEIGHT)).toBeCloseTo(-1 / WALK_SCROLL_SCREENS, 9);
    });

    it('keeps the target between the door and the cabinet, however far the scroll goes', () => {
        expect(movedTarget(0.9, 0.5)).toBe(1);
        expect(movedTarget(0.1, -0.5)).toBe(0);
        expect(movedTarget(0.25, 0.25)).toBe(0.5);
    });
});

describe('following the scroll', () => {
    it('glides towards the target without passing it', () => {
        const next = followTarget(0, 1, 1 / 60);

        expect(next).toBeGreaterThan(0);
        expect(next).toBeLessThan(1);
        expect(followTarget(1, 0, 1 / 60)).toBeGreaterThan(0);
    });

    it('covers about two thirds of the gap in TIMINGS.walkFollow', () => {
        expect(followTarget(0, 1, TIMINGS.walkFollow)).toBeCloseTo(1 - Math.exp(-1), 9);
    });

    it('moves the same over one long frame as over several short ones', () => {
        let shown = 0;

        for (let frame = 0; frame < 4; frame += 1) {
            shown = followTarget(shown, 0.8, 1 / 120);
        }

        expect(shown).toBeCloseTo(followTarget(0, 0.8, 4 / 120), 9);
    });

    it('lands exactly on the target once close, so the walk can tell it has arrived', () => {
        expect(followTarget(0.9999, 1, 1 / 60)).toBe(1);
        expect(followTarget(0.0001, 0, 1 / 60)).toBe(0);
    });
});

describe('autoplay after a click on the door', () => {
    it('starts at the ramp speed and eases to the clips\' own speed over TIMINGS.doorRamp', () => {
        expect(autoplayRate(0, 1.6)).toBe(1.6);
        expect(autoplayRate(TIMINGS.doorRamp / 2, 1.6)).toBeLessThan(1.6);
        expect(autoplayRate(TIMINGS.doorRamp / 2, 1.6)).toBeGreaterThan(1);
        expect(autoplayRate(TIMINGS.doorRamp, 1.6)).toBe(1);
        expect(autoplayRate(TIMINGS.doorRamp * 3, 1.6)).toBe(1);
    });
});

describe('sharing the walk between the clips', () => {
    const durations = [5, 6];

    it('starts at the beginning of the first clip', () => {
        expect(clipAt(0, durations)).toEqual({ index: 0, time: 0 });
    });

    it('gives each clip a share as long as it is', () => {
        expect(clipAt(2.5 / 11, durations)).toEqual({ index: 0, time: expect.closeTo(2.5, 9) });
        expect(clipAt(8 / 11, durations)).toEqual({ index: 1, time: expect.closeTo(3, 9) });
    });

    it('holds the first clip\'s last frame exactly where the clips meet', () => {
        expect(clipAt(5 / 11, durations)).toEqual({ index: 0, time: expect.closeTo(5, 9) });
    });

    it('ends at the end of the last clip, and stays within the walk', () => {
        expect(clipAt(1, durations)).toEqual({ index: 1, time: 6 });
        expect(clipAt(1.5, durations)).toEqual({ index: 1, time: 6 });
        expect(clipAt(-0.5, durations)).toEqual({ index: 0, time: 0 });
    });
});

describe('the walk', () => {
    let pending: FrameRequestCallback | null = null;
    let clock = 0;

    beforeEach(() => {
        pending = null;
        clock = performance.now();
        vi.stubGlobal('window', {
            requestAnimationFrame: (callback: FrameRequestCallback) => {
                pending = callback;

                return 1;
            },
            cancelAnimationFrame: () => {
                pending = null;
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    /** Runs frames of this length until the walk stops asking for them, or the limit is reached. */
    function runFrames(seconds: number, limit: number): number {
        let frames = 0;

        while (pending && frames < limit) {
            const callback = pending;

            pending = null;
            clock += seconds * 1000;
            callback(clock);
            frames += 1;
        }

        return frames;
    }

    function fakeView(overrides: Partial<WalkView> = {}): WalkView & { shown: number[] } {
        const shown: number[] = [];

        return {
            shown,
            isReady: () => true,
            hasFailed: () => false,
            duration: () => 10,
            show: (progress) => void shown.push(progress),
            arrive: vi.fn((onArrived: () => void) => onArrived()),
            leave: vi.fn(),
            kill: vi.fn(),
            ...overrides,
        };
    }

    function startWalk(input: WalkInput, view: WalkView, fallback: () => WalkView = () => fakeView()) {
        const onArrive = vi.fn();
        const onLeave = vi.fn();
        const walk = scrubWalk({ input, rampFrom: 1.6, view, fallback, onArrive, onLeave });

        return { walk, onArrive, onLeave };
    }

    it('follows a scroll to the cabinet and arrives there once', () => {
        const input = { target: 1, autoplay: false };
        const view = fakeView();
        const { onArrive, onLeave } = startWalk(input, view);

        runFrames(1 / 60, 600);

        expect(view.shown.at(-1)).toBe(1);
        expect(view.arrive).toHaveBeenCalledTimes(1);
        expect(onArrive).toHaveBeenCalledTimes(1);
        expect(onLeave).not.toHaveBeenCalled();
        expect(pending).toBeNull();
    });

    it('rests where the visitor stopped scrolling, without arriving or leaving', () => {
        const input = { target: 0.4, autoplay: false };
        const view = fakeView();
        const { onArrive, onLeave } = startWalk(input, view);

        runFrames(1 / 60, 600);

        expect(view.shown.at(-1)).toBe(0.4);
        expect(onArrive).not.toHaveBeenCalled();
        expect(onLeave).not.toHaveBeenCalled();
        expect(pending).not.toBeNull();
    });

    it('puts the storefront back and walks out once scrolled all the way back to the door', () => {
        const input = { target: 0.3, autoplay: false };
        const view = fakeView();
        const { onArrive, onLeave } = startWalk(input, view);

        runFrames(1 / 60, 60);
        input.target = 0;
        runFrames(1 / 60, 600);

        expect(view.leave).toHaveBeenCalledTimes(1);
        expect(onLeave).toHaveBeenCalledTimes(1);
        expect(onArrive).not.toHaveBeenCalled();
    });

    it('plays itself to the cabinet after a click, a little quicker than the clips\' own length', () => {
        const input = { ...createWalkInput(), autoplay: true };
        const { onArrive, onLeave } = startWalk(input, fakeView());

        const frames = runFrames(1 / 60, 1200);

        expect(onArrive).toHaveBeenCalledTimes(1);
        expect(onLeave).not.toHaveBeenCalled();
        expect(frames / 60).toBeLessThan(10);
        expect(frames / 60).toBeGreaterThan(9);
    });

    it('hands autoplay over to the visitor\'s scroll, from wherever it had got to', () => {
        const input = { ...createWalkInput(), autoplay: true };
        const view = fakeView();
        const { onArrive } = startWalk(input, view);

        runFrames(1 / 60, 120);
        input.autoplay = false;
        const reached = input.target;
        runFrames(1 / 60, 600);

        expect(reached).toBeGreaterThan(0);
        expect(view.shown.at(-1)).toBe(reached);
        expect(onArrive).not.toHaveBeenCalled();
    });

    it('holds at the door while the clips load', () => {
        let ready = false;
        const input = { target: 1, autoplay: false };
        const view = fakeView({ isReady: () => ready });
        const { onArrive } = startWalk(input, view);

        runFrames(1 / 60, 30);
        expect(view.shown).toEqual([]);

        ready = true;
        runFrames(1 / 60, 600);
        expect(view.shown[0]).toBeLessThan(0.2);
        expect(onArrive).toHaveBeenCalledTimes(1);
    });

    it('lets the stills take over from a view that fails, carrying on from the same point', () => {
        let failed = false;
        const input = { target: 0.5, autoplay: false };
        const clips = fakeView({ hasFailed: () => failed });
        const stills = fakeView();
        startWalk(input, clips, () => stills);

        runFrames(1 / 60, 600);
        const reached = clips.shown.at(-1);
        failed = true;
        runFrames(1 / 60, 1);

        expect(clips.kill).toHaveBeenCalledTimes(1);
        expect(stills.shown).toEqual([reached]);
    });

    it('stops asking for frames once killed, as when Skip intro cuts the walk short', () => {
        const input = { target: 0.5, autoplay: false };
        const view = fakeView();
        const { walk } = startWalk(input, view);

        runFrames(1 / 60, 10);
        walk.kill();

        expect(pending).toBeNull();
        expect(view.kill).toHaveBeenCalledTimes(1);
    });
});
