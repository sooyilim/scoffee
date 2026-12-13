import { gsap } from 'gsap';
import type { Clip } from '../config/scenes';
import { TIMINGS } from '../config/timings';
import type { Rect } from '../lib/coverRect';
import { NARROW_WIDTH } from './layout';

/**
 * Plays generated clips as one continuous camera move: the moves to and from
 * the doorway view. The walk-in follows the scroll instead (walkScrub.ts). Each clip is a muted
 * <video> in the walk layer. The next clip starts when the previous one ends and
 * fades in over its last frame, and the last clip hands over to the still it
 * ends on. If a clip will not play or stalls, the still fallback takes over
 * from wherever the move had got to.
 */

/** Anything the stage kills when the state changes. */
export interface Disposable {
    kill: () => void;
}

export interface ClipStep {
    video: HTMLVideoElement;
    clip: Clip;
    /** Where the clip's frame sits on screen as it starts, and as it ends. Both match the stills it joins. */
    from: Rect;
    to: Rect;
}

export interface ClipPlan {
    steps: ClipStep[];
    /** The layer holding the videos. */
    layer: HTMLElement;
    /** Shown under the last clip as it ends, then uncovered. */
    landing: HTMLElement;
    /** Hidden once the clips have covered them. */
    covered: HTMLElement[];
    onDone: () => void;
    /** Takes over when a clip fails, and returns what to kill instead. */
    onFail: () => Disposable;
}

export function playClips(plan: ClipPlan): Disposable {
    const { steps, layer, landing, covered } = plan;
    const cleanups: (() => void)[] = [];
    let fallback: Disposable | null = null;
    let finished = false;

    function stop(): void {
        cleanups.splice(0).forEach((cleanup) => cleanup());
        steps.forEach(({ video }) => video.pause());
    }

    function fail(): void {
        if (finished) {
            return;
        }

        finished = true;
        stop();
        gsap.set(layer, { autoAlpha: 0 });
        fallback = plan.onFail();
    }

    function playStep(index: number): void {
        const step = steps[index];
        const { video, clip } = step;
        const isFirst = index === 0;
        const isLast = index === steps.length - 1;

        gsap.set(video, { ...rectProps(step.from), opacity: isFirst ? 1 : 0, zIndex: index + 1 });
        video.currentTime = 0;
        video.playbackRate = clip.rate;

        const watch = watchPlayback(video, fail);

        cleanups.push(watch);

        video.play().catch(fail);

        onFirstFrame(video, () => {
            if (finished) {
                return;
            }

            const duration = Math.max(video.duration / clip.rate, 0.1);
            const tweens = [gsap.to(video, { ...rectProps(step.to), duration, ease: 'power1.inOut' })];

            if (isFirst) {
                gsap.set(layer, { autoAlpha: 1 });
                gsap.set(covered, { autoAlpha: 0, delay: 0.05 });
            } else {
                // Fades in over the previous clip's last frame, which is then put away so it never shows round the edges.
                const previous = steps.slice(0, index).map((earlier) => earlier.video);

                tweens.push(gsap.to(video, { opacity: 1, duration: TIMINGS.clipJoin, onComplete: () => void gsap.set(previous, { opacity: 0 }) }));
            }

            // The still it lands on waits underneath, so the edges round a clip that shrinks to fit it show that still's scene.
            if (isLast) {
                gsap.set(landing, { autoAlpha: 1 });
            }

            cleanups.push(() => tweens.forEach((tween) => tween.kill()));
        });

        const onEnded = (): void => {
            watch();

            if (isLast) {
                land();
            } else {
                playStep(index + 1);
            }
        };

        video.addEventListener('ended', onEnded, { once: true });
        cleanups.push(() => video.removeEventListener('ended', onEnded));
    }

    function land(): void {
        const handOver = gsap.to(layer, {
            autoAlpha: 0,
            duration: TIMINGS.clipJoin,
            onComplete: () => {
                finished = true;
                stop();
                plan.onDone();
            },
        });

        cleanups.push(() => handOver.kill());
    }

    playStep(0);

    return {
        kill(): void {
            finished = true;
            stop();
            fallback?.kill();
        },
    };
}

/** The clip's 720p copy on narrow screens, when it has one. */
export function sourceFor(clip: Clip): string {
    const isNarrow = window.matchMedia(`(max-width: ${NARROW_WIDTH - 1}px)`).matches;

    return isNarrow && clip.smallSrc ? clip.smallSrc : clip.src;
}

function rectProps(rect: Rect): { left: number; top: number; width: number; height: number } {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

/** Calls back on the first decoded frame, so a clip is never revealed while still black. */
function onFirstFrame(video: HTMLVideoElement, callback: () => void): void {
    // Older Safari has no requestVideoFrameCallback; 'playing' comes a little before the frame paints.
    const requestFrame: ((frame: VideoFrameRequestCallback) => number) | undefined = video.requestVideoFrameCallback?.bind(video);

    if (requestFrame) {
        requestFrame(() => callback());
    } else {
        video.addEventListener('playing', callback, { once: true });
    }
}

/** Fails a clip that errors, or stops advancing for TIMINGS.playbackStallTimeout. Returns the cleanup. */
function watchPlayback(video: HTMLVideoElement, onStall: () => void): () => void {
    let lastTime = -1;
    let lastProgress = performance.now();

    const timer = window.setInterval(() => {
        if (video.ended) {
            return;
        }

        if (video.currentTime !== lastTime) {
            lastTime = video.currentTime;
            lastProgress = performance.now();
        } else if (performance.now() - lastProgress > TIMINGS.playbackStallTimeout * 1000) {
            onStall();
        }
    }, 100);

    video.addEventListener('error', onStall);

    return () => {
        window.clearInterval(timer);
        video.removeEventListener('error', onStall);
    };
}
