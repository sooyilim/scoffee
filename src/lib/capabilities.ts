import { useSyncExternalStore } from 'react';

/**
 * What this device and visitor can and want: WebGL 2 for the 3D scone, reduced
 * motion, a modest device, a touch screen. Each check is cheap and safe to call
 * before React renders.
 */

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const COARSE_POINTER_QUERY = '(pointer: coarse)';
/** At or below either of these, the device counts as low-end. */
const LOW_END_CORES = 4;
const LOW_END_MEMORY_GB = 4;

let webgl2Support: boolean | null = null;

/** True when the browser can create a WebGL 2 context. Checked once and remembered. */
export function canRender3d(): boolean {
    if (webgl2Support === null) {
        try {
            const context = document.createElement('canvas').getContext('webgl2');

            webgl2Support = context !== null;
            context?.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {
            webgl2Support = false;
        }
    }

    return webgl2Support;
}

export function prefersReducedMotion(): boolean {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** Follows the reduced-motion setting, so a change in the system settings applies straight away. */
export function usePrefersReducedMotion(): boolean {
    return useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion, () => false);
}

/** Four cores or fewer, or 4 GB of memory or less (deviceMemory exists only in Chromium). */
export function isLowEndDevice(): boolean {
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const cores = navigator.hardwareConcurrency;

    return (cores > 0 && cores <= LOW_END_CORES) || (memory !== undefined && memory <= LOW_END_MEMORY_GB);
}

export function isCoarsePointer(): boolean {
    return window.matchMedia(COARSE_POINTER_QUERY).matches;
}

function subscribeToReducedMotion(onChange: () => void): () => void {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);

    query.addEventListener('change', onChange);

    return () => query.removeEventListener('change', onChange);
}
