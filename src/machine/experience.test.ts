import { describe, expect, it } from 'vitest';
import { FLAVOUR_IDS, type FlavourId } from '../config/flavours';
import { createInitialSnapshot, flavourOf, isIntro, isLocked, isOverviewState, renderModeFor, transition } from './experience';
import type { ExperienceEvent, ExperienceSnapshot, ExperienceState, StateName } from './types';

type EventType = ExperienceEvent['type'];

/** What a transition should produce, on top of a snapshot with nothing loaded. */
interface Outcome {
    state: ExperienceState;
    loaded?: FlavourId[];
    failed?: FlavourId[];
    arrivedByDeepLink?: boolean;
}

const EARL_GREY: FlavourId = 'earl-grey';
const OREO: FlavourId = 'oreo';

const CABINET: ExperienceState = { name: 'cabinet', focusFlavour: null };

const INTRO_NAMES: StateName[] = ['exterior', 'entering'];
const LOCKED_NAMES: StateName[] = ['entering', 'toOverview', 'toCabinet', 'zooming', 'revealing', 'switching', 'returning'];

/** One state of each kind. The flavour states are about Earl Grey; the switch runs from Oreo to Earl Grey. */
const STATES: Record<StateName, ExperienceState> = {
    exterior: { name: 'exterior' },
    entering: { name: 'entering' },
    cabinet: CABINET,
    toOverview: { name: 'toOverview' },
    overview: { name: 'overview' },
    toCabinet: { name: 'toCabinet' },
    zooming: { name: 'zooming', flavour: EARL_GREY },
    loading: { name: 'loading', flavour: EARL_GREY },
    revealing: { name: 'revealing', flavour: EARL_GREY },
    product: { name: 'product', flavour: EARL_GREY },
    switching: { name: 'switching', from: OREO, flavour: EARL_GREY },
    returning: { name: 'returning', flavour: EARL_GREY },
};

/** One event of each type. Selections pick Oreo; asset events report Earl Grey. */
const EVENTS: { [Type in EventType]: Extract<ExperienceEvent, { type: Type }> } = {
    DOOR_OPENED: { type: 'DOOR_OPENED' },
    ENTRANCE_FINISHED: { type: 'ENTRANCE_FINISHED' },
    WALKED_OUT: { type: 'WALKED_OUT' },
    SKIP_INTRO: { type: 'SKIP_INTRO' },
    SHOW_OVERVIEW: { type: 'SHOW_OVERVIEW' },
    MOVE_FINISHED: { type: 'MOVE_FINISHED' },
    SELECT: { type: 'SELECT', flavour: OREO },
    ZOOM_FINISHED: { type: 'ZOOM_FINISHED' },
    ASSETS_READY: { type: 'ASSETS_READY', flavour: EARL_GREY },
    ASSETS_FAILED: { type: 'ASSETS_FAILED', flavour: EARL_GREY },
    REVEAL_FINISHED: { type: 'REVEAL_FINISHED' },
    SWITCH: { type: 'SWITCH', flavour: OREO },
    SWAP_FINISHED: { type: 'SWAP_FINISHED' },
    BACK: { type: 'BACK' },
    RETURN_FINISHED: { type: 'RETURN_FINISHED' },
    RESTART: { type: 'RESTART' },
};

/**
 * Every move the machine makes from STATES on EVENTS, starting from a snapshot
 * with nothing loaded and arrivedByDeepLink true. Any pair not listed is dropped.
 */
const TRANSITIONS: Record<StateName, Partial<Record<EventType, Outcome>>> = {
    exterior: {
        DOOR_OPENED: { state: { name: 'entering' } },
        SKIP_INTRO: { state: CABINET },
        ...assetsRecordedIn(STATES.exterior),
    },
    entering: {
        ENTRANCE_FINISHED: { state: CABINET },
        WALKED_OUT: { state: { name: 'exterior' } },
        SKIP_INTRO: { state: CABINET },
        ...assetsRecordedIn(STATES.entering),
    },
    cabinet: {
        SELECT: { state: { name: 'zooming', flavour: OREO } },
        SHOW_OVERVIEW: { state: { name: 'toOverview' } },
        RESTART: { state: { name: 'exterior' }, arrivedByDeepLink: false },
        ...assetsRecordedIn(STATES.cabinet),
    },
    toOverview: {
        MOVE_FINISHED: { state: { name: 'overview' } },
        BACK: { state: { name: 'toCabinet' } },
        ...assetsRecordedIn(STATES.toOverview),
    },
    overview: {
        BACK: { state: { name: 'toCabinet' } },
        ...assetsRecordedIn(STATES.overview),
    },
    toCabinet: {
        MOVE_FINISHED: { state: CABINET },
        ...assetsRecordedIn(STATES.toCabinet),
    },
    zooming: {
        ZOOM_FINISHED: { state: { name: 'loading', flavour: EARL_GREY } },
        BACK: { state: { name: 'returning', flavour: EARL_GREY } },
        ...assetsRecordedIn(STATES.zooming),
    },
    loading: {
        BACK: { state: { name: 'returning', flavour: EARL_GREY } },
        ASSETS_READY: { state: { name: 'revealing', flavour: EARL_GREY }, loaded: [EARL_GREY] },
        ASSETS_FAILED: { state: { name: 'revealing', flavour: EARL_GREY }, failed: [EARL_GREY] },
    },
    revealing: {
        REVEAL_FINISHED: { state: { name: 'product', flavour: EARL_GREY } },
        BACK: { state: { name: 'returning', flavour: EARL_GREY } },
        ...assetsRecordedIn(STATES.revealing),
    },
    product: {
        SWITCH: { state: { name: 'switching', from: EARL_GREY, flavour: OREO } },
        BACK: { state: { name: 'returning', flavour: EARL_GREY } },
        RESTART: { state: { name: 'exterior' }, arrivedByDeepLink: false },
        ...assetsRecordedIn(STATES.product),
    },
    switching: {
        SWAP_FINISHED: { state: { name: 'loading', flavour: EARL_GREY } },
        BACK: { state: { name: 'returning', flavour: EARL_GREY } },
        ...assetsRecordedIn(STATES.switching),
    },
    returning: {
        RETURN_FINISHED: { state: { name: 'cabinet', focusFlavour: EARL_GREY } },
        ...assetsRecordedIn(STATES.returning),
    },
};

const PAIRS = Object.values(STATES).flatMap((state) =>
    Object.values(EVENTS).map((event) => ({ from: state.name, on: event.type, state, event, outcome: TRANSITIONS[state.name][event.type] })),
);

const MOVES = PAIRS.flatMap(({ outcome, ...pair }) => (outcome ? [{ ...pair, outcome }] : []));
const DROPS = PAIRS.filter((pair) => !pair.outcome);

/** Earl Grey's assets reporting in, without changing where the visitor is. */
function assetsRecordedIn(state: ExperienceState): Partial<Record<EventType, Outcome>> {
    return {
        ASSETS_READY: { state, loaded: [EARL_GREY] },
        ASSETS_FAILED: { state, failed: [EARL_GREY] },
    };
}

function expectedSnapshot(outcome: Outcome): ExperienceSnapshot {
    return {
        state: outcome.state,
        loaded: new Set(outcome.loaded),
        failed: new Set(outcome.failed),
        canRender3d: true,
        arrivedByDeepLink: outcome.arrivedByDeepLink ?? true,
    };
}

function snapshotIn(state: ExperienceState, overrides: Partial<Omit<ExperienceSnapshot, 'state'>> = {}): ExperienceSnapshot {
    return { state, loaded: new Set(), failed: new Set(), canRender3d: true, arrivedByDeepLink: false, ...overrides };
}

function afterEvents(start: ExperienceSnapshot, events: ExperienceEvent[]): ExperienceSnapshot {
    return events.reduce(transition, start);
}

/** Sends each event in turn and returns the state after each one. */
function statesAlong(start: ExperienceSnapshot, events: ExperienceEvent[]): ExperienceState[] {
    const states: ExperienceState[] = [];
    let current = start;

    for (const event of events) {
        current = transition(current, event);
        states.push(current.state);
    }

    return states;
}

describe('transition table', () => {
    it.each(MOVES)('moves from $from on $on to the listed snapshot', ({ state, event, outcome }) => {
        const snapshot = snapshotIn(state, { arrivedByDeepLink: true });

        const next = transition(snapshot, event);

        expect(next).toEqual(expectedSnapshot(outcome));
    });

    it.each(DROPS)('drops $on in $from, returning the same snapshot', ({ state, event }) => {
        const snapshot = snapshotIn(state, { arrivedByDeepLink: true });

        const next = transition(snapshot, event);

        expect(next).toBe(snapshot);
    });

    it('leaves the snapshot it was given untouched', () => {
        const snapshot = snapshotIn(STATES.loading);

        transition(snapshot, EVENTS.ASSETS_READY);

        expect(snapshot).toEqual(snapshotIn(STATES.loading));
    });

    it.each(Object.values(STATES))('drops an unknown event from untyped code in $name', (state) => {
        const snapshot = snapshotIn(state);

        const next = transition(snapshot, { type: 'NOT_AN_EVENT' } as unknown as ExperienceEvent);

        expect(next).toBe(snapshot);
    });
});

describe('initial snapshot', () => {
    it('starts a first visit on the street with nothing loaded', () => {
        const snapshot = createInitialSnapshot({ deepLinkFlavour: null, hasVisitedThisSession: false, canRender3d: true });

        expect(snapshot).toEqual(snapshotIn({ name: 'exterior' }));
    });

    it('starts a second visit in the same tab at the cabinet with no scone focused', () => {
        const snapshot = createInitialSnapshot({ deepLinkFlavour: null, hasVisitedThisSession: true, canRender3d: true });

        expect(snapshot).toEqual(snapshotIn(CABINET));
    });

    it('opens a deep-linked flavour in loading and marks the visit as deep-linked', () => {
        const snapshot = createInitialSnapshot({ deepLinkFlavour: EARL_GREY, hasVisitedThisSession: false, canRender3d: true });

        expect(snapshot).toEqual(snapshotIn({ name: 'loading', flavour: EARL_GREY }, { arrivedByDeepLink: true }));
    });

    it('opens the deep-linked flavour rather than the cabinet on a second visit', () => {
        const snapshot = createInitialSnapshot({ deepLinkFlavour: EARL_GREY, hasVisitedThisSession: true, canRender3d: true });

        expect(snapshot).toEqual(snapshotIn({ name: 'loading', flavour: EARL_GREY }, { arrivedByDeepLink: true }));
    });

    it('remembers that WebGL 2 is missing', () => {
        const snapshot = createInitialSnapshot({ deepLinkFlavour: null, hasVisitedThisSession: false, canRender3d: false });

        expect(snapshot.canRender3d).toBe(false);
    });
});

describe('walk-in', () => {
    it('walks from the street to the cabinet in one take after the door', () => {
        const start = snapshotIn(STATES.exterior);

        const states = statesAlong(start, [EVENTS.DOOR_OPENED, EVENTS.ENTRANCE_FINISHED]);

        expect(states).toEqual([{ name: 'entering' }, CABINET]);
    });

    it('walks back out to the street when scrolled back to the door, and can walk in again', () => {
        const start = snapshotIn(STATES.exterior);

        const states = statesAlong(start, [EVENTS.DOOR_OPENED, EVENTS.WALKED_OUT, EVENTS.DOOR_OPENED, EVENTS.ENTRANCE_FINISHED]);

        expect(states).toEqual([{ name: 'entering' }, { name: 'exterior' }, { name: 'entering' }, CABINET]);
    });

    it('accepts Skip intro in exactly the two states isIntro reports', () => {
        const skippable = Object.values(STATES).filter((state) => {
            const snapshot = snapshotIn(state);

            return transition(snapshot, EVENTS.SKIP_INTRO) !== snapshot;
        });

        expect(skippable.map(({ name }) => name)).toEqual(INTRO_NAMES);
        expect(Object.values(STATES).filter(isIntro).map(({ name }) => name)).toEqual(INTRO_NAMES);
    });

    it('drops the end of a walk-in that was skipped', () => {
        const skipped = transition(snapshotIn(STATES.entering), EVENTS.SKIP_INTRO);

        const next = transition(skipped, EVENTS.ENTRANCE_FINISHED);

        expect(skipped.state).toEqual(CABINET);
        expect(next).toBe(skipped);
    });
});

describe('café overview', () => {
    it('goes from the cabinet to the overview and back', () => {
        const start = snapshotIn(CABINET);

        const states = statesAlong(start, [EVENTS.SHOW_OVERVIEW, EVENTS.MOVE_FINISHED, EVENTS.BACK, EVENTS.MOVE_FINISHED]);

        expect(states).toEqual([{ name: 'toOverview' }, { name: 'overview' }, { name: 'toCabinet' }, CABINET]);
    });

    it('turns back to the cabinet when Back comes while still moving to the overview', () => {
        const start = snapshotIn(STATES.toOverview);

        const states = statesAlong(start, [EVENTS.BACK, EVENTS.MOVE_FINISHED]);

        expect(states).toEqual([{ name: 'toCabinet' }, CABINET]);
    });

    it('reports exactly the move to the overview and the overview itself as overview states', () => {
        const overviewStates = Object.values(STATES).filter(isOverviewState);

        expect(overviewStates.map(({ name }) => name)).toEqual(['toOverview', 'overview']);
    });

    it.each([STATES.overview, STATES.toOverview, STATES.toCabinet])('offers no scones and no door in $name', (state) => {
        const snapshot = snapshotIn(state);

        const results = [transition(snapshot, EVENTS.DOOR_OPENED), ...FLAVOUR_IDS.map((flavour) => transition(snapshot, { type: 'SELECT', flavour }))];

        expect(results.filter((next) => next !== snapshot)).toEqual([]);
    });
});

describe('locks', () => {
    it('locks exactly the seven running transitions', () => {
        const locked = Object.values(STATES).filter(isLocked);

        expect(locked.map(({ name }) => name)).toEqual(LOCKED_NAMES);
    });

    it.each(LOCKED_NAMES.map((name) => STATES[name]))('drops the door and every selection while $name runs', (state) => {
        const snapshot = snapshotIn(state);

        const results = [
            transition(snapshot, EVENTS.DOOR_OPENED),
            ...FLAVOUR_IDS.flatMap((flavour) => [transition(snapshot, { type: 'SELECT', flavour }), transition(snapshot, { type: 'SWITCH', flavour })]),
        ];

        expect(results.filter((next) => next !== snapshot)).toEqual([]);
    });
});

describe('choosing a flavour', () => {
    it('opens a flavour from the cabinet through zoom, loading and reveal to the product', () => {
        const start = snapshotIn(CABINET);

        const states = statesAlong(start, [
            { type: 'SELECT', flavour: EARL_GREY },
            EVENTS.ZOOM_FINISHED,
            { type: 'ASSETS_READY', flavour: EARL_GREY },
            EVENTS.REVEAL_FINISHED,
        ]);

        expect(states).toEqual([
            { name: 'zooming', flavour: EARL_GREY },
            { name: 'loading', flavour: EARL_GREY },
            { name: 'revealing', flavour: EARL_GREY },
            { name: 'product', flavour: EARL_GREY },
        ]);
    });

    it.each(['ASSETS_READY', 'ASSETS_FAILED'] as const)('reveals straight after the zoom when %s arrives during it', (type) => {
        const start = snapshotIn(CABINET);

        const next = afterEvents(start, [{ type: 'SELECT', flavour: EARL_GREY }, { type, flavour: EARL_GREY }, EVENTS.ZOOM_FINISHED]);

        expect(next.state).toEqual({ name: 'revealing', flavour: EARL_GREY });
    });

    it('skips loading for a flavour prefetched while the visitor browsed the cabinet', () => {
        const start = snapshotIn(CABINET);

        const next = afterEvents(start, [{ type: 'ASSETS_READY', flavour: EARL_GREY }, { type: 'SELECT', flavour: EARL_GREY }, EVENTS.ZOOM_FINISHED]);

        expect(next.state).toEqual({ name: 'revealing', flavour: EARL_GREY });
    });

    it('keeps loading when a different flavour reports ready', () => {
        const start = snapshotIn({ name: 'loading', flavour: EARL_GREY });

        const next = transition(start, { type: 'ASSETS_READY', flavour: OREO });

        expect(next).toEqual(snapshotIn({ name: 'loading', flavour: EARL_GREY }, { loaded: new Set([OREO]) }));
    });

    it.each(['ASSETS_READY', 'ASSETS_FAILED'] as const)('returns the same snapshot when %s repeats for a flavour', (type) => {
        const once = transition(snapshotIn(CABINET), { type, flavour: OREO });

        const twice = transition(once, { type, flavour: OREO });

        expect(twice).toBe(once);
    });

    it('keeps assets that arrive after Back and reveals at once on the next visit', () => {
        const start = snapshotIn(CABINET);

        const states = statesAlong(start, [
            { type: 'SELECT', flavour: EARL_GREY },
            EVENTS.ZOOM_FINISHED,
            EVENTS.BACK,
            EVENTS.RETURN_FINISHED,
            { type: 'ASSETS_READY', flavour: EARL_GREY },
            { type: 'SELECT', flavour: EARL_GREY },
            EVENTS.ZOOM_FINISHED,
        ]);

        expect(states).toEqual([
            { name: 'zooming', flavour: EARL_GREY },
            { name: 'loading', flavour: EARL_GREY },
            { name: 'returning', flavour: EARL_GREY },
            { name: 'cabinet', focusFlavour: EARL_GREY },
            { name: 'cabinet', focusFlavour: EARL_GREY },
            { name: 'zooming', flavour: EARL_GREY },
            { name: 'revealing', flavour: EARL_GREY },
        ]);
    });
});

describe('switching', () => {
    it('drops a switch to the flavour already open', () => {
        const snapshot = snapshotIn({ name: 'product', flavour: EARL_GREY }, { loaded: new Set([EARL_GREY]) });

        const next = transition(snapshot, { type: 'SWITCH', flavour: EARL_GREY });

        expect(next).toBe(snapshot);
    });

    it('reveals the new flavour straight after the swap when it is already loaded', () => {
        const start = snapshotIn({ name: 'product', flavour: EARL_GREY }, { loaded: new Set([EARL_GREY, OREO]) });

        const states = statesAlong(start, [{ type: 'SWITCH', flavour: OREO }, EVENTS.SWAP_FINISHED, EVENTS.REVEAL_FINISHED]);

        expect(states).toEqual([
            { name: 'switching', from: EARL_GREY, flavour: OREO },
            { name: 'revealing', flavour: OREO },
            { name: 'product', flavour: OREO },
        ]);
    });

    it('waits in loading after the swap until the new flavour, not the old one, is ready', () => {
        const start = snapshotIn({ name: 'product', flavour: EARL_GREY });

        const states = statesAlong(start, [
            { type: 'SWITCH', flavour: OREO },
            EVENTS.SWAP_FINISHED,
            { type: 'ASSETS_READY', flavour: EARL_GREY },
            { type: 'ASSETS_READY', flavour: OREO },
        ]);

        expect(states).toEqual([
            { name: 'switching', from: EARL_GREY, flavour: OREO },
            { name: 'loading', flavour: OREO },
            { name: 'loading', flavour: OREO },
            { name: 'revealing', flavour: OREO },
        ]);
    });
});

describe('Back', () => {
    it.each([
        { from: 'zooming', state: STATES.zooming },
        { from: 'loading', state: STATES.loading },
        { from: 'revealing', state: STATES.revealing },
        { from: 'product', state: STATES.product },
        { from: 'switching from Oreo to Earl Grey', state: STATES.switching },
    ])('returns from $from to the cabinet with Earl Grey focused', ({ state }) => {
        const start = snapshotIn(state);

        const states = statesAlong(start, [EVENTS.BACK, EVENTS.RETURN_FINISHED]);

        expect(states).toEqual([
            { name: 'returning', flavour: EARL_GREY },
            { name: 'cabinet', focusFlavour: EARL_GREY },
        ]);
    });

    it('returns a deep-linked visitor to the cabinet without the walk-in', () => {
        const start = createInitialSnapshot({ deepLinkFlavour: EARL_GREY, hasVisitedThisSession: false, canRender3d: true });

        const next = afterEvents(start, [{ type: 'ASSETS_READY', flavour: EARL_GREY }, EVENTS.REVEAL_FINISHED, EVENTS.BACK, EVENTS.RETURN_FINISHED]);

        expect(next).toEqual(snapshotIn({ name: 'cabinet', focusFlavour: EARL_GREY }, { loaded: new Set([EARL_GREY]), arrivedByDeepLink: true }));
    });
});

describe('Walk in from the street', () => {
    it('sends a deep-linked visitor to the street, forgetting the deep link but keeping assets and WebGL support', () => {
        const start = snapshotIn(STATES.product, {
            loaded: new Set([EARL_GREY]),
            failed: new Set([OREO]),
            canRender3d: false,
            arrivedByDeepLink: true,
        });

        const next = transition(start, EVENTS.RESTART);

        expect(next).toEqual(
            snapshotIn({ name: 'exterior' }, { loaded: new Set([EARL_GREY]), failed: new Set([OREO]), canRender3d: false, arrivedByDeepLink: false }),
        );
    });
});

describe('stale completion events', () => {
    it.each([
        { stale: 'the zoom finishing after Back', events: [{ type: 'SELECT', flavour: EARL_GREY }, EVENTS.BACK], late: EVENTS.ZOOM_FINISHED, during: 'returning' },
        {
            stale: 'the reveal finishing after Back',
            events: [{ type: 'SELECT', flavour: EARL_GREY }, { type: 'ASSETS_READY', flavour: EARL_GREY }, EVENTS.ZOOM_FINISHED, EVENTS.BACK],
            late: EVENTS.REVEAL_FINISHED,
            during: 'returning',
        },
        {
            stale: 'the swap finishing after Back',
            events: [
                { type: 'SELECT', flavour: EARL_GREY },
                { type: 'ASSETS_READY', flavour: EARL_GREY },
                EVENTS.ZOOM_FINISHED,
                EVENTS.REVEAL_FINISHED,
                { type: 'SWITCH', flavour: OREO },
                EVENTS.BACK,
            ],
            late: EVENTS.SWAP_FINISHED,
            during: 'returning',
        },
        { stale: 'a second Back while returning', events: [{ type: 'SELECT', flavour: EARL_GREY }, EVENTS.BACK], late: EVENTS.BACK, during: 'returning' },
        {
            stale: 'a reveal finishing while the assets are still loading',
            events: [{ type: 'SELECT', flavour: EARL_GREY }, EVENTS.ZOOM_FINISHED],
            late: EVENTS.REVEAL_FINISHED,
            during: 'loading',
        },
        {
            stale: 'the zoom finishing again once the product is open',
            events: [{ type: 'SELECT', flavour: EARL_GREY }, { type: 'ASSETS_READY', flavour: EARL_GREY }, EVENTS.ZOOM_FINISHED, EVENTS.REVEAL_FINISHED],
            late: EVENTS.ZOOM_FINISHED,
            during: 'product',
        },
        {
            stale: 'the return finishing again at the cabinet',
            events: [{ type: 'SELECT', flavour: EARL_GREY }, EVENTS.BACK, EVENTS.RETURN_FINISHED],
            late: EVENTS.RETURN_FINISHED,
            during: 'cabinet',
        },
    ] satisfies { stale: string; events: ExperienceEvent[]; late: ExperienceEvent; during: StateName }[])('drops $stale', ({ events, late, during }) => {
        const before = afterEvents(snapshotIn(CABINET), events);

        const next = transition(before, late);

        expect(before.state.name).toBe(during);
        expect(next).toBe(before);
    });
});

describe('flavourOf', () => {
    it.each([
        { state: STATES.exterior, flavour: null },
        { state: STATES.entering, flavour: null },
        { state: { name: 'cabinet', focusFlavour: OREO }, flavour: null },
        { state: STATES.toOverview, flavour: null },
        { state: STATES.overview, flavour: null },
        { state: STATES.toCabinet, flavour: null },
        { state: STATES.zooming, flavour: EARL_GREY },
        { state: STATES.loading, flavour: EARL_GREY },
        { state: STATES.revealing, flavour: EARL_GREY },
        { state: STATES.product, flavour: EARL_GREY },
        { state: STATES.switching, flavour: EARL_GREY },
        { state: STATES.returning, flavour: EARL_GREY },
    ] satisfies { state: ExperienceState; flavour: FlavourId | null }[])('names $flavour as the flavour of $state.name', ({ state, flavour }) => {
        expect(flavourOf(state)).toBe(flavour);
    });
});

describe('render mode', () => {
    it('renders a loaded flavour in 3D when WebGL 2 is available', () => {
        const snapshot = snapshotIn(STATES.product, { loaded: new Set([EARL_GREY]) });

        expect(renderModeFor(snapshot, EARL_GREY)).toBe('3d');
    });

    it('renders every flavour statically without WebGL 2', () => {
        const snapshot = snapshotIn(CABINET, { canRender3d: false, loaded: new Set(FLAVOUR_IDS) });

        const modes = FLAVOUR_IDS.map((flavour) => renderModeFor(snapshot, flavour));

        expect(modes).toEqual(FLAVOUR_IDS.map(() => 'static'));
    });

    it('renders only the failed flavour statically', () => {
        const snapshot = snapshotIn(CABINET, { loaded: new Set([OREO]), failed: new Set([EARL_GREY]) });

        const modes = { earlGrey: renderModeFor(snapshot, EARL_GREY), oreo: renderModeFor(snapshot, OREO) };

        expect(modes).toEqual({ earlGrey: 'static', oreo: '3d' });
    });

    it('keeps an open product open on its static render when its 3D fails late', () => {
        const start = snapshotIn(STATES.product, { loaded: new Set([EARL_GREY]) });

        const next = transition(start, { type: 'ASSETS_FAILED', flavour: EARL_GREY });

        expect(next.state).toEqual(STATES.product);
        expect(renderModeFor(next, EARL_GREY)).toBe('static');
    });
});
