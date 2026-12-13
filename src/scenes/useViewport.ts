import { useSyncExternalStore } from 'react';
import type { Size } from '../lib/coverRect';

let current: Size = readViewport();

/** The viewport's size in CSS pixels, updated on resize and rotation. */
export function useViewport(): Size {
    return useSyncExternalStore(subscribe, getSnapshot);
}

function subscribe(onChange: () => void): () => void {
    function onResize(): void {
        const next = readViewport();

        if (next.width !== current.width || next.height !== current.height) {
            current = next;
            onChange();
        }
    }

    window.addEventListener('resize', onResize);

    return () => window.removeEventListener('resize', onResize);
}

function getSnapshot(): Size {
    return current;
}

function readViewport(): Size {
    return { width: window.innerWidth, height: window.innerHeight };
}
