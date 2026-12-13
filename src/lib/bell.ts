import { useSyncExternalStore } from 'react';
import { TIMINGS } from '../config/timings';
import { isBellMuted, MUTED_KEY } from './visitMemory';

/**
 * The shop bell. Browsers only let a page make sound after the visitor does
 * something (a click, a tap or a key; rolling the wheel does not count), so
 * those unlock audio and the bell then rings on cue inside the door clip. The
 * visitor can mute it; the choice is remembered.
 */

/** Any rate works for decoding: the decoded sound plays in the real context at its own rate. */
const DECODE_SAMPLE_RATE = 48000;

let context: AudioContext | null = null;
let sound: Promise<AudioBuffer | null> | null = null;
let muted = isBellMuted();
const listeners = new Set<() => void>();

/**
 * Fetches and decodes the bell once, ahead of the click. Decoding uses a
 * throwaway offline context, so the real one is only made inside the click, as
 * browsers expect.
 */
export function prepareBell(src: string): void {
    if (typeof OfflineAudioContext === 'undefined') {
        return;
    }

    sound ??= fetch(src)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`The bell returned ${response.status}.`))))
        .then((data) => new OfflineAudioContext(1, 1, DECODE_SAMPLE_RATE).decodeAudioData(data))
        .catch(() => null);
}

/** Call from inside a click, tap or key press: lets the bell ring later, after it has passed. */
export function unlockAudio(): void {
    void audioContext()?.resume();
}

/** Plays the bell from this many seconds into the sound. Silent until audio is unlocked: a bell held back would ring late. */
export function ringBell(from = 0): void {
    const audio = audioContext();

    if (muted || !audio || audio.state !== 'running' || !sound) {
        return;
    }

    void sound.then((buffer) => {
        if (!buffer || muted) {
            return;
        }

        const source = audio.createBufferSource();
        const volume = audio.createGain();
        const end = audio.currentTime + buffer.duration - from;

        volume.gain.setValueAtTime(1, Math.max(audio.currentTime, end - TIMINGS.bellFadeOut));
        volume.gain.linearRampToValueAtTime(0, end);
        source.buffer = buffer;
        source.connect(volume).connect(audio.destination);
        source.start(0, from);
    });
}

export function setMuted(value: boolean): void {
    muted = value;

    try {
        window.localStorage.setItem(MUTED_KEY, value ? '1' : '0');
    } catch {
        // Storage can be blocked; the choice then lasts for this visit only.
    }

    listeners.forEach((listener) => listener());
}

export function useMuted(): boolean {
    return useSyncExternalStore(
        (onChange) => {
            listeners.add(onChange);

            return () => listeners.delete(onChange);
        },
        () => muted,
    );
}

function audioContext(): AudioContext | null {
    if (!context && typeof AudioContext !== 'undefined') {
        context = new AudioContext();
    }

    return context;
}
