import { gsap } from 'gsap';
import { TIMINGS } from '../config/timings';
import type { Rect } from '../lib/coverRect';
import type { Disposable } from './clipPlayback';

/**
 * The walk-in follows the visitor's scroll. Rolling the wheel, swiping up or
 * pressing the down arrow moves the camera from the door towards the cabinet;
 * the other way walks it back, and all the way back is the street again. The
 * page itself never scrolls: the stage reads those gestures into
 * WalkInput.target, and every frame the walk eases what it shows towards it. A
 * click on the door plays the walk by itself instead, until the visitor scrolls.
 *
 * Progress runs from 0 at the door to 1 at the cabinet, and the clips share it
 * by length. Clips are seeked frame by frame, so they are encoded with a
 * keyframe every 6 frames (PLAN.md, section 9): a seek then never decodes more
 * than five frames, forwards or backwards.
 */

/** The whole walk, from the door to the cabinet, takes this many screen heights of scrolling. */
export const WALK_SCROLL_SCREENS = 2.5;
/** An arrow key moves the walk this share of the way, and Page Down or Page Up this share. */
export const ARROW_STEP = 0.08;
export const PAGE_STEP = 0.25;
/** Closer than this to where the visitor has scrolled counts as there. */
const SETTLED = 0.0005;
/** Pixels per line, for wheels that report in lines. */
const LINE_HEIGHT = 16;
/** WheelEvent.deltaMode values, kept here so the maths runs without a DOM. */
const DELTA_LINE = 1;
const DELTA_PAGE = 2;
/** A frame longer than this (a background tab, a stall) counts as this long, so the walk never leaps. */
const LONGEST_FRAME = 0.1;
/** Half a frame of the 24 fps clips: a clip closer than this to where it should be is left alone. */
const HALF_FRAME = 1 / 48;

/** Where the visitor wants the walk to be. The stage writes it; the walk reads it every frame. */
export interface WalkInput {
    /** 0 at the door, 1 at the cabinet. */
    target: number;
    /** True after a click on the door: the walk moves the target itself, at the clips' own speed, until the visitor scrolls. */
    autoplay: boolean;
}

export function createWalkInput(): WalkInput {
    return { target: 0, autoplay: false };
}

/** A wheel's movement in pixels, whether it reports in pixels, lines or pages. */
export function wheelPixels(deltaY: number, deltaMode: number, pageHeight: number): number {
    if (deltaMode === DELTA_LINE) {
        return deltaY * LINE_HEIGHT;
    }

    return deltaMode === DELTA_PAGE ? deltaY * pageHeight : deltaY;
}

/** The share of the walk that this many pixels of scrolling covers: negative pixels walk back. */
export function scrollShare(pixels: number, pageHeight: number): number {
    return pixels / (pageHeight * WALK_SCROLL_SCREENS);
}

/** The target after moving it by a share of the walk, kept between the door and the cabinet. */
export function movedTarget(target: number, share: number): number {
    return clamp(target + share, 0, 1);
}

/** Eases what the walk shows towards the target, the same over any length of frame, and lands exactly on it once close. */
export function followTarget(shown: number, target: number, seconds: number): number {
    const next = target + (shown - target) * Math.exp(-seconds / TIMINGS.walkFollow);

    return Math.abs(next - target) < SETTLED ? target : next;
}

/** After a click on the door, the walk's speed as a multiple of the clips' own: it starts at rampFrom and eases to 1 over TIMINGS.doorRamp. */
export function autoplayRate(elapsed: number, rampFrom: number): number {
    const share = clamp(elapsed / TIMINGS.doorRamp, 0, 1);

    return rampFrom + (1 - rampFrom) * (1 - (1 - share) ** 2);
}

export interface ClipPosition {
    index: number;
    /** Seconds into that clip. */
    time: number;
}

/** Which clip the walk is in at this progress, and how far into it. Each clip takes a share of the walk as long as it is. */
export function clipAt(progress: number, durations: readonly number[]): ClipPosition {
    let remaining = clamp(progress, 0, 1) * durations.reduce((total, duration) => total + duration, 0);

    for (let index = 0; index < durations.length - 1; index += 1) {
        if (remaining <= durations[index]) {
            return { index, time: remaining };
        }

        remaining -= durations[index];
    }

    const last = durations.length - 1;

    return { index: last, time: Math.min(remaining, durations[last]) };
}

/** What the walk is drawn with: the clips, or the stills standing in for them. */
export interface WalkView {
    /** False until the view can show the walk. The walk holds at the door meanwhile. */
    isReady: () => boolean;
    /** True once the view cannot go on: the stills take over from wherever the walk had got to. */
    hasFailed: () => boolean;
    /** The walk's length at the clips' own speed, in seconds. */
    duration: () => number;
    show: (progress: number) => void;
    /** At the cabinet: hands over to it, then calls back. */
    arrive: (onArrived: () => void) => void;
    /** Back at the door: the storefront again. */
    leave: () => void;
    kill: () => void;
}

export interface WalkPlan {
    input: WalkInput;
    /** How fast autoplay starts, as a multiple of the clips' own speed. */
    rampFrom: number;
    view: WalkView;
    /** Takes over when the view fails. */
    fallback: () => WalkView;
    /** Reached the cabinet. */
    onArrive: () => void;
    /** Walked all the way back to the door. */
    onLeave: () => void;
}

/** Runs the walk until it reaches the cabinet or walks back out to the street. */
export function scrubWalk(plan: WalkPlan): Disposable {
    const { input } = plan;
    let view = plan.view;
    let shown = 0;
    let autoplayed = 0;
    let lastFrame = performance.now();
    let frame = window.requestAnimationFrame(tick);
    let finished = false;

    function tick(now: number): void {
        const seconds = Math.min(Math.max(now - lastFrame, 0) / 1000, LONGEST_FRAME);

        lastFrame = now;

        if (view.hasFailed()) {
            view.kill();
            view = plan.fallback();
        }

        if (!view.isReady()) {
            frame = window.requestAnimationFrame(tick);

            return;
        }

        if (input.autoplay) {
            autoplayed += seconds;
            input.target = movedTarget(input.target, (seconds * autoplayRate(autoplayed, plan.rampFrom)) / view.duration());
            shown = input.target;
        } else {
            shown = followTarget(shown, input.target, seconds);
        }

        view.show(shown);

        if (shown === 1) {
            finished = true;
            view.arrive(plan.onArrive);

            return;
        }

        if (shown === 0 && input.target === 0 && !input.autoplay) {
            finished = true;
            view.leave();
            plan.onLeave();

            return;
        }

        frame = window.requestAnimationFrame(tick);
    }

    return {
        kill(): void {
            if (!finished) {
                window.cancelAnimationFrame(frame);
            }

            finished = true;
            view.kill();
        },
    };
}

export interface ScrubStep {
    video: HTMLVideoElement;
    /** Where the clip's frame sits on screen as it starts, and as it ends. Both match the stills it joins. Read every frame, so a resize mid-walk is followed. */
    from: () => Rect;
    to: () => Rect;
    /** Runs each time the walk passes this many seconds into the clip going forwards. */
    cue?: { at: number; run: () => void };
}

export interface ClipViewPlan {
    steps: ScrubStep[];
    /** The layer holding the videos. */
    layer: HTMLElement;
    /** Shown under the last clip, so the edges round a clip that shrinks to fit it show its scene; then uncovered. */
    landing: HTMLElement;
    /** Hidden once a clip covers them, and shown again back at the door. */
    covered: HTMLElement[];
}

/**
 * The walk drawn with the clips: each frame seeks the clip the walk is in and
 * moves it between the stills it joins. Clip B fades in over clip A's last frame
 * as it starts. A clip that errors, will not load, or stops seeking fails the view.
 */
export function clipWalkView({ steps, layer, landing, covered }: ClipViewPlan): WalkView {
    const createdAt = performance.now();
    const seekStartedAt = new Map<HTMLVideoElement, number>();
    const ease = gsap.parseEase('power1.inOut');
    let errored = false;
    let revealed = false;
    let previous: ClipPosition | null = null;
    let handOver: gsap.core.Tween | null = null;

    const onError = (): void => {
        errored = true;
    };

    steps.forEach(({ video }) => {
        video.addEventListener('error', onError);
        video.pause();
        prime(video);
    });

    const durations = (): number[] => steps.map(({ video }) => video.duration);
    const isReady = (): boolean => steps.every(({ video }) => video.readyState >= HTMLMediaElement.HAVE_METADATA && Number.isFinite(video.duration) && video.duration > 0);

    function seek(video: HTMLVideoElement, time: number): void {
        // A seek still under way is left to finish; the next frame asks again.
        if (video.seeking || Math.abs(video.currentTime - time) < HALF_FRAME) {
            return;
        }

        video.currentTime = time;
        seekStartedAt.set(video, performance.now());
    }

    function rectAt(step: ScrubStep, share: number): Rect {
        const from = step.from();
        const to = step.to();
        const eased = ease(clamp(share, 0, 1));

        return {
            left: from.left + (to.left - from.left) * eased,
            top: from.top + (to.top - from.top) * eased,
            width: from.width + (to.width - from.width) * eased,
            height: from.height + (to.height - from.height) * eased,
        };
    }

    function runCues(position: ClipPosition): void {
        const cue = steps[position.index].cue;
        // How far into this clip the walk was a frame ago: at its start if it has just come in from an earlier clip, past its end if from a later one.
        const before = !previous || previous.index < position.index ? 0 : previous.index > position.index ? Infinity : previous.time;

        if (cue && before < cue.at && position.time >= cue.at) {
            cue.run();
        }

        previous = position;
    }

    return {
        isReady,
        hasFailed(): boolean {
            const now = performance.now();
            const timeout = TIMINGS.playbackStallTimeout * 1000;
            const stuck = steps.some(({ video }) => video.seeking && now - (seekStartedAt.get(video) ?? now) > timeout);

            return errored || stuck || (!isReady() && now - createdAt > timeout);
        },
        duration: () => durations().reduce((total, duration) => total + duration, 0),
        show(progress: number): void {
            const lengths = durations();
            const position = clipAt(progress, lengths);
            const active = steps[position.index].video;
            // Clip B fades in over clip A's last frame, by how far the walk is into clip B.
            const joining = position.index > 0 ? Math.min(position.time / TIMINGS.clipJoin, 1) : 1;

            runCues(position);

            steps.forEach((step, index) => {
                const lastFrame = Math.max(lengths[index] - HALF_FRAME, 0);

                if (index === position.index) {
                    seek(step.video, Math.min(position.time, lastFrame));
                    gsap.set(step.video, { ...rectAt(step, position.time / lengths[index]), opacity: joining, zIndex: index + 1 });
                } else if (index === position.index - 1 && joining < 1) {
                    seek(step.video, lastFrame);
                    gsap.set(step.video, { ...rectAt(step, 1), opacity: 1, zIndex: index + 1 });
                } else {
                    gsap.set(step.video, { opacity: 0 });
                }
            });

            // Clip A's first frame matches the storefront, which is put away only once a frame is there to cover it.
            if (!revealed && active.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
                revealed = true;
            }

            if (revealed) {
                gsap.set(layer, { autoAlpha: 1 });
                gsap.set(covered, { autoAlpha: 0 });
            }

            gsap.set(landing, { autoAlpha: position.index === steps.length - 1 ? 1 : 0 });
        },
        arrive(onArrived: () => void): void {
            gsap.set(landing, { autoAlpha: 1 });
            handOver = gsap.to(layer, {
                autoAlpha: 0,
                duration: TIMINGS.clipJoin,
                onComplete: () => {
                    // Put away, so a later move that plays another clip in this layer is not covered by them.
                    gsap.set(
                        steps.map(({ video }) => video),
                        { opacity: 0 },
                    );
                    onArrived();
                },
            });
        },
        leave(): void {
            gsap.set(covered, { autoAlpha: 1 });
            gsap.set([layer, landing], { autoAlpha: 0 });
        },
        kill(): void {
            handOver?.kill();
            steps.forEach(({ video }) => {
                video.removeEventListener('error', onError);
                video.pause();
            });
        },
    };
}

/**
 * Some browsers (iOS Safari) load no frames for a video that has never played,
 * whatever its preload says. A muted inline clip may play without a gesture, so
 * it is started and stopped at once to fetch its frames.
 */
function prime(video: HTMLVideoElement): void {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        return;
    }

    video.play().then(
        () => video.pause(),
        () => undefined,
    );
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}
