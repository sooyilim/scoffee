import type { FlavourId } from '../config/flavours';
import type { ExperienceEvent, ExperienceSnapshot, ExperienceState, InitialOptions, RenderMode, StateName } from './types';

/**
 * The experience as a pure state machine. `transition` returns the same
 * snapshot object when an event does not apply, so callers can tell a dropped
 * event by identity. Timelines, video and history live outside it.
 */

/** Transitions that ignore new selections until they finish. */
const LOCKED_STATES: ReadonlySet<StateName> = new Set(['entering', 'toOverview', 'toCabinet', 'zooming', 'revealing', 'switching', 'returning']);

/** The walk from the street to the cabinet. Skip intro works in both. */
const INTRO_STATES: ReadonlySet<StateName> = new Set(['exterior', 'entering']);

/** Away from the cabinet in the café overview, or on the way there. Back returns to the cabinet. */
const OVERVIEW_STATES: ReadonlySet<StateName> = new Set(['toOverview', 'overview']);

/** States about one flavour, from which Back returns to the cabinet. */
const PRODUCT_STATES: ReadonlySet<StateName> = new Set(['zooming', 'loading', 'revealing', 'product', 'switching']);

export function createInitialSnapshot({ deepLinkFlavour, hasVisitedThisSession, canRender3d }: InitialOptions): ExperienceSnapshot {
    const base = { loaded: new Set<FlavourId>(), failed: new Set<FlavourId>(), canRender3d };

    if (deepLinkFlavour) {
        return { ...base, state: { name: 'loading', flavour: deepLinkFlavour }, arrivedByDeepLink: true };
    }

    const state: ExperienceState = hasVisitedThisSession ? { name: 'cabinet', focusFlavour: null } : { name: 'exterior' };

    return { ...base, state, arrivedByDeepLink: false };
}

export function isLocked(state: ExperienceState): boolean {
    return LOCKED_STATES.has(state.name);
}

export function isIntro(state: ExperienceState): boolean {
    return INTRO_STATES.has(state.name);
}

export function isOverviewState(state: ExperienceState): boolean {
    return OVERVIEW_STATES.has(state.name);
}

/** About one flavour: Back and Escape return to the cabinet from here. */
export function isProductState(state: ExperienceState): boolean {
    return PRODUCT_STATES.has(state.name);
}

/** The flavour a state is about, if any. */
export function flavourOf(state: ExperienceState): FlavourId | null {
    return 'flavour' in state ? state.flavour : null;
}

/** Ready to reveal: loaded, or failed over to the static render. */
export function isReady(snapshot: ExperienceSnapshot, flavour: FlavourId): boolean {
    return snapshot.loaded.has(flavour) || snapshot.failed.has(flavour);
}

export function renderModeFor(snapshot: ExperienceSnapshot, flavour: FlavourId): RenderMode {
    return snapshot.canRender3d && !snapshot.failed.has(flavour) ? '3d' : 'static';
}

export function transition(snapshot: ExperienceSnapshot, event: ExperienceEvent): ExperienceSnapshot {
    const { state } = snapshot;

    switch (event.type) {
        case 'ASSETS_READY':
            return revealIfWaiting(remember(snapshot, 'loaded', event.flavour), event.flavour);

        case 'ASSETS_FAILED':
            return revealIfWaiting(remember(snapshot, 'failed', event.flavour), event.flavour);

        case 'DOOR_OPENED':
            return state.name === 'exterior' ? withState(snapshot, { name: 'entering' }) : snapshot;

        case 'ENTRANCE_FINISHED':
            return state.name === 'entering' ? withState(snapshot, { name: 'cabinet', focusFlavour: null }) : snapshot;

        case 'WALKED_OUT':
            return state.name === 'entering' ? withState(snapshot, { name: 'exterior' }) : snapshot;

        case 'SHOW_OVERVIEW':
            return state.name === 'cabinet' ? withState(snapshot, { name: 'toOverview' }) : snapshot;

        case 'MOVE_FINISHED':
            if (state.name === 'toOverview') {
                return withState(snapshot, { name: 'overview' });
            }

            return state.name === 'toCabinet' ? withState(snapshot, { name: 'cabinet', focusFlavour: null }) : snapshot;

        case 'SKIP_INTRO':
            return isIntro(state) ? withState(snapshot, { name: 'cabinet', focusFlavour: null }) : snapshot;

        case 'SELECT':
            return state.name === 'cabinet' ? withState(snapshot, { name: 'zooming', flavour: event.flavour }) : snapshot;

        case 'ZOOM_FINISHED':
            return state.name === 'zooming' ? openFlavour(snapshot, state.flavour) : snapshot;

        case 'REVEAL_FINISHED':
            return state.name === 'revealing' ? withState(snapshot, { name: 'product', flavour: state.flavour }) : snapshot;

        case 'SWITCH':
            if (state.name !== 'product' || state.flavour === event.flavour) {
                return snapshot;
            }

            return withState(snapshot, { name: 'switching', from: state.flavour, flavour: event.flavour });

        case 'SWAP_FINISHED':
            return state.name === 'switching' ? openFlavour(snapshot, state.flavour) : snapshot;

        case 'BACK':
            if (isOverviewState(state)) {
                return withState(snapshot, { name: 'toCabinet' });
            }

            if (!isProductState(state)) {
                return snapshot;
            }

            return withState(snapshot, { name: 'returning', flavour: flavourOf(state) as FlavourId });

        case 'RETURN_FINISHED':
            return state.name === 'returning' ? withState(snapshot, { name: 'cabinet', focusFlavour: state.flavour }) : snapshot;

        case 'RESTART':
            if (state.name !== 'cabinet' && state.name !== 'product') {
                return snapshot;
            }

            return { ...snapshot, state: { name: 'exterior' }, arrivedByDeepLink: false };

        // An event from untyped code (a stray message, a typo) is dropped like any other that does not apply.
        default:
            return snapshot;
    }
}

function withState(snapshot: ExperienceSnapshot, state: ExperienceState): ExperienceSnapshot {
    return { ...snapshot, state };
}

/** After the zoom or the swap: reveal now if the assets are in, otherwise wait for them. */
function openFlavour(snapshot: ExperienceSnapshot, flavour: FlavourId): ExperienceSnapshot {
    return withState(snapshot, { name: isReady(snapshot, flavour) ? 'revealing' : 'loading', flavour });
}

function revealIfWaiting(snapshot: ExperienceSnapshot, flavour: FlavourId): ExperienceSnapshot {
    const { state } = snapshot;

    if (state.name === 'loading' && state.flavour === flavour) {
        return withState(snapshot, { name: 'revealing', flavour });
    }

    return snapshot;
}

/** Adds a flavour to the loaded or failed set, keeping the snapshot when nothing changes. */
function remember(snapshot: ExperienceSnapshot, key: 'loaded' | 'failed', flavour: FlavourId): ExperienceSnapshot {
    if (snapshot[key].has(flavour)) {
        return snapshot;
    }

    return { ...snapshot, [key]: new Set([...snapshot[key], flavour]) };
}
