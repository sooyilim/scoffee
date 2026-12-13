/**
 * Helpers for the home page's tall sections whose stage sticks to the screen
 * while the page scrolls through it, and whose films play along with the
 * scroll: the kitchen and the oven (src/kitchenStory.ts) and the way into the
 * café (src/cafeEntrance.ts).
 */

/** How quickly a glided value catches up with the scroll: lower is softer and slower to settle. */
const SMOOTHING = 4.5;

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));

/**
 * Runs a frame callback on every animation frame while a section is near the
 * screen, and not at all otherwise. The callback gets the seconds since the
 * last frame, but Infinity on the first frame after the section comes near
 * again: the page may have moved far while it was away, so whatever glides
 * should be where it belongs at once rather than replay the way there (that
 * flashed past clips, 13 Dec). A section that is not shown (display: none)
 * never runs it.
 */
export function whileNearScreen(section: HTMLElement, onFrame: (seconds: number) => void): void {
    let running = false;
    let last = 0;
    let resuming = true;

    const frame = (now: number) => {
        if (!running) {
            return;
        }

        onFrame(resuming ? Infinity : Math.min((now - last) / 1000, 0.1));
        resuming = false;
        last = now;
        requestAnimationFrame(frame);
    };

    new IntersectionObserver(
        ([entry]) => {
            if (entry.isIntersecting && !running) {
                running = true;
                last = performance.now();
                requestAnimationFrame(frame);
            } else if (!entry.isIntersecting) {
                running = false;
                resuming = true;
            }
        },
        { rootMargin: '50% 0px' },
    ).observe(section);
}

/** Glides a shown value towards a target with a little inertia, so a flick of the wheel glides rather than jumps. Infinity seconds jumps straight there. */
export function glider(smoothing = SMOOTHING): (target: number, seconds: number) => number {
    let shown: number | null = null;

    return (target, seconds) => {
        shown = shown === null ? target : shown + (target - shown) * (1 - Math.exp(-seconds * smoothing));

        if (Math.abs(target - shown) < 0.00002) {
            shown = target;
        }

        return shown;
    };
}

/** How far a section has arrived: 0 while its top is at the foot of the screen, 1 once its top reaches the top. */
export function arrivalProgress(section: HTMLElement, screenHeight: number): number {
    return clamp((screenHeight - section.getBoundingClientRect().top) / screenHeight);
}

/** How far the page has scrolled through a section whose stage sticks: 0 as its top reaches the top of the screen, 1 as its foot reaches the foot. */
export function pinnedProgress(section: HTMLElement, screenHeight: number): number {
    const travel = section.offsetHeight - screenHeight;

    return travel > 0 ? clamp(-section.getBoundingClientRect().top / travel) : 0;
}

/** Shows one moment of a clip, as a share of its length, never starting a new seek while one is still under way. */
export function scrubTo(video: HTMLVideoElement, share: number, frameSeconds: number): void {
    if (!video.duration) {
        return;
    }

    const goal = clamp(share * video.duration, 0, video.duration - frameSeconds);

    if (!video.seeking && Math.abs(video.currentTime - goal) > frameSeconds / 2) {
        video.currentTime = goal;
    }
}

/** Some browsers (iOS Safari) show no frames of a video that has never played: start and stop each once. */
export function wake(videos: HTMLVideoElement[]): void {
    for (const video of videos) {
        video
            .play()
            .then(() => video.pause())
            .catch(() => {
                // Refused: the first seek loads a frame anyway.
            });
    }
}

/** Smooth step from 0 at `from` to 1 at `to`. */
export function ease(value: number, from = 0, to = 1): number {
    const share = clamp((value - from) / (to - from));

    return share * share * (3 - 2 * share);
}
