import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlavourId } from '../config/flavours';
import { TIMINGS } from '../config/timings';
import { canRender3d, usePrefersReducedMotion } from '../lib/capabilities';
import { preloadFlavour } from '../lib/flavourAssets';
import { rememberVisit, VISITED_KEY } from '../lib/visitMemory';
import { createInitialSnapshot, flavourOf, isIntro, isOverviewState, isProductState, isReady, transition } from './experience';
import { HISTORY_MARKER, flavourFromPath, pathForFlavour, pathForState } from './history';
import type { ExperienceEvent, ExperienceSnapshot, ExperienceState } from './types';

/** The history marker of the café overview, which keeps the address / but gets an entry so Back returns to the cabinet. */
const OVERVIEW_ENTRY = 'overview';

export interface ExperienceControls {
    snapshot: ExperienceSnapshot;
    /** Sends an event to the machine. Returns false when the machine dropped it. */
    dispatch: (event: ExperienceEvent) => boolean;
    /** The on-screen Back and Escape: the browser's Back when this app pushed the entry, so history stays in step. */
    requestBack: () => void;
    /** Hover, focus or press on a flavour: starts loading it. */
    intent: (flavour: FlavourId) => void;
    reducedMotion: boolean;
}

/**
 * Runs the state machine in React and connects it to the browser: the address
 * bar and history, Escape, session memory and asset loading. Scenes render from
 * the snapshot and send events through dispatch.
 */
export function useExperience(): ExperienceControls {
    const [snapshot, setSnapshot] = useState(createStartingSnapshot);
    const snapshotRef = useRef(snapshot);
    const inFlight = useRef(new Set<FlavourId>());
    const reducedMotion = usePrefersReducedMotion();

    const send = useCallback((event: ExperienceEvent): boolean => {
        const next = transition(snapshotRef.current, event);

        if (next === snapshotRef.current) {
            return false;
        }

        snapshotRef.current = next;
        setSnapshot(next);

        return true;
    }, []);

    const intent = useCallback(
        (flavour: FlavourId): void => {
            if (isReady(snapshotRef.current, flavour) || inFlight.current.has(flavour)) {
                return;
            }

            inFlight.current.add(flavour);

            let settled = false;
            const settle = (event: ExperienceEvent): void => {
                if (settled) {
                    return;
                }

                settled = true;
                window.clearTimeout(timeout);
                inFlight.current.delete(flavour);
                send(event);
            };
            const timeout = window.setTimeout(() => settle({ type: 'ASSETS_FAILED', flavour }), TIMINGS.assetLoadTimeout * 1000);

            // Without WebGL 2 the decoded photo is all there is to wait for, so it still counts as ready.
            preloadFlavour(flavour).then(
                () => settle({ type: 'ASSETS_READY', flavour }),
                () => settle({ type: 'ASSETS_FAILED', flavour }),
            );
        },
        [send],
    );

    const dispatch = useCallback(
        (event: ExperienceEvent): boolean => {
            if (event.type === 'SELECT' || event.type === 'SWITCH') {
                intent(event.flavour);
            }

            return send(event);
        },
        [intent, send],
    );

    const requestBack = useCallback((): void => {
        if (isEntryPushedByApp()) {
            window.history.back();
        } else {
            dispatch({ type: 'BACK' });
        }
    }, [dispatch]);

    // A deep link: start loading at once, and put the cabinet behind it in history so the browser's Back reaches it.
    useEffect(() => {
        const deepLinkFlavour = flavourOf(snapshotRef.current.state);

        if (!snapshotRef.current.arrivedByDeepLink || !deepLinkFlavour) {
            return;
        }

        intent(deepLinkFlavour);

        if (!isEntryPushedByApp()) {
            window.history.replaceState(null, '', '/');
            window.history.pushState(markerFor(deepLinkFlavour), '', pathForFlavour(deepLinkFlavour));
        }
    }, [intent]);

    // The address bar follows the state: selecting pushes an entry, switching replaces it, leaving returns to /.
    const { state } = snapshot;

    useEffect(() => {
        const path = pathForState(state);

        if (state.name === 'toOverview' && !isEntryPushedByApp()) {
            window.history.pushState(markerFor(OVERVIEW_ENTRY), '', path);

            return;
        }

        if (path === window.location.pathname) {
            return;
        }

        const flavour = flavourOf(state);

        if (path === '/' || !flavour) {
            window.history.replaceState(null, '', path);
        } else if (isEntryPushedByApp()) {
            window.history.replaceState(markerFor(flavour), '', path);
        } else {
            window.history.pushState(markerFor(flavour), '', path);
        }
    }, [state]);

    useEffect(() => {
        if (state.name === 'cabinet') {
            rememberVisit();
        }
    }, [state.name]);

    // The browser's Back and Forward buttons.
    useEffect(() => {
        function onPopState(): void {
            const current = snapshotRef.current.state;
            const flavour = flavourFromPath(window.location.pathname);
            let accepted = false;

            if (window.location.pathname === '/') {
                accepted = dispatch({ type: 'BACK' });
            } else if (flavour && current.name === 'cabinet') {
                accepted = dispatch({ type: 'SELECT', flavour });
            } else if (flavour && current.name === 'product') {
                accepted = dispatch({ type: 'SWITCH', flavour });
            }

            if (!accepted) {
                restoreAddress(snapshotRef.current.state);
            }
        }

        window.addEventListener('popstate', onPopState);

        return () => window.removeEventListener('popstate', onPopState);
    }, [dispatch]);

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent): void {
            if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) {
                return;
            }

            const current = snapshotRef.current.state;

            if (isIntro(current)) {
                dispatch({ type: 'SKIP_INTRO' });
            } else if (isProductState(current) || isOverviewState(current)) {
                requestBack();
            }
        }

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [dispatch, requestBack]);

    return { snapshot, dispatch, requestBack, intent, reducedMotion };
}

function createStartingSnapshot(): ExperienceSnapshot {
    return createInitialSnapshot({
        deepLinkFlavour: flavourFromPath(window.location.pathname),
        hasVisitedThisSession: hasVisitedThisSession(),
        canRender3d: canRender3d(),
    });
}

/** The history entry this app pushes: for a flavour, or for the café overview. */
function markerFor(view: FlavourId | typeof OVERVIEW_ENTRY): Record<string, string> {
    return { [HISTORY_MARKER]: view };
}

function isEntryPushedByApp(): boolean {
    const entry: unknown = window.history.state;

    return typeof entry === 'object' && entry !== null && HISTORY_MARKER in entry;
}

/** Puts the address bar back in step with the state after a history move the machine dropped. */
function restoreAddress(state: ExperienceState): void {
    const path = pathForState(state);
    const flavour = flavourOf(state);

    if (path !== window.location.pathname) {
        window.history.replaceState(path !== '/' && flavour ? markerFor(flavour) : null, '', path);
    }
}

/** Session storage can be missing or throw (private windows, blocked storage); the walk-in then simply plays again. */
function hasVisitedThisSession(): boolean {
    try {
        return window.sessionStorage.getItem(VISITED_KEY) === '1';
    } catch {
        return false;
    }
}
