const MOBILE_QUERY = '(max-width: 767px), (pointer: coarse)';
const MOBILE_TIER = { pixelRatio: 1.5, particleCount: 14, shadowMapSize: 1024 };
const DESKTOP_TIER = { pixelRatio: 2, particleCount: 36, shadowMapSize: 2048 };

const FPS_FLOOR = 30;
const FRAMES_PER_WINDOW = 90;
/** Consecutive slow windows required, so a single hitch does not downgrade the scene. */
const SLOW_WINDOWS_TO_TRIGGER = 2;
/** A gap this long means the tab was backgrounded, not that rendering is slow. */
const STALL_MS = 250;

/**
 * Render budget for this device, decided once at start-up.
 *
 * @returns {{ isMobile: boolean, pixelRatio: number, particleCount: number, shadowMapSize: number }}
 */
export function getQuality() {
    const isMobile = window.matchMedia(MOBILE_QUERY).matches;
    const tier = isMobile ? MOBILE_TIER : DESKTOP_TIER;

    return {
        isMobile,
        particleCount: tier.particleCount,
        shadowMapSize: tier.shadowMapSize,
        pixelRatio: Math.min(window.devicePixelRatio, tier.pixelRatio),
    };
}

/**
 * Returns a per-frame sampler that calls `onSlow` once if the frame rate stays
 * under FPS_FLOOR. The first window is ignored because it contains shader
 * compilation.
 *
 * @param {() => void} onSlow
 * @returns {(deltaMs: number) => void}
 */
export function createFpsWatch(onSlow) {
    let frames = 0;
    let elapsedMs = 0;
    let slowWindows = 0;
    let isWarmedUp = false;
    let hasTriggered = false;

    return (deltaMs) => {
        if (hasTriggered) {
            return;
        }

        if (deltaMs > STALL_MS) {
            frames = 0;
            elapsedMs = 0;
            return;
        }

        frames += 1;
        elapsedMs += deltaMs;

        if (frames < FRAMES_PER_WINDOW) {
            return;
        }

        const fps = (frames / elapsedMs) * 1000;
        frames = 0;
        elapsedMs = 0;

        if (!isWarmedUp) {
            isWarmedUp = true;
            return;
        }

        slowWindows = fps < FPS_FLOOR ? slowWindows + 1 : 0;

        if (slowWindows >= SLOW_WINDOWS_TO_TRIGGER) {
            hasTriggered = true;
            onSlow();
        }
    };
}
