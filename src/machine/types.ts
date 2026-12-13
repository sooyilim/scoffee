import type { FlavourId } from '../config/flavours';

/** Where the visitor is. States that carry a flavour are about that flavour. */
export type ExperienceState =
    | { name: 'exterior' }
    /** The one-take walk-in: the door opens and the camera turns to the cabinet, following the visitor's scroll. */
    | { name: 'entering' }
    /** focusFlavour is the scone whose button gets focus on arrival, after Back. */
    | { name: 'cabinet'; focusFlavour: FlavourId | null }
    /** The camera moving from the cabinet to the café overview, and back. */
    | { name: 'toOverview' }
    | { name: 'overview' }
    | { name: 'toCabinet' }
    | { name: 'zooming'; flavour: FlavourId }
    | { name: 'loading'; flavour: FlavourId }
    | { name: 'revealing'; flavour: FlavourId }
    | { name: 'product'; flavour: FlavourId }
    /** Closing the current flavour (from) and opening the chosen one (flavour). */
    | { name: 'switching'; from: FlavourId; flavour: FlavourId }
    | { name: 'returning'; flavour: FlavourId };

export type StateName = ExperienceState['name'];

export type ExperienceEvent =
    /** The visitor clicked the door, or scrolled towards it. */
    | { type: 'DOOR_OPENED' }
    | { type: 'ENTRANCE_FINISHED' }
    /** The visitor scrolled the walk-in all the way back to the door. */
    | { type: 'WALKED_OUT' }
    | { type: 'SKIP_INTRO' }
    /** The cabinet's "Café overview" button. */
    | { type: 'SHOW_OVERVIEW' }
    /** The camera finished moving to the overview or back to the cabinet. */
    | { type: 'MOVE_FINISHED' }
    | { type: 'SELECT'; flavour: FlavourId }
    | { type: 'ZOOM_FINISHED' }
    /** A flavour's assets finished loading. Accepted in any state. */
    | { type: 'ASSETS_READY'; flavour: FlavourId }
    /** A flavour's 3D assets failed; it shows the static render instead. Accepted in any state. */
    | { type: 'ASSETS_FAILED'; flavour: FlavourId }
    | { type: 'REVEAL_FINISHED' }
    | { type: 'SWITCH'; flavour: FlavourId }
    | { type: 'SWAP_FINISHED' }
    /** On-screen Back, Escape, or the browser's Back button: from a flavour or the overview to the cabinet. */
    | { type: 'BACK' }
    | { type: 'RETURN_FINISHED' }
    /** "Walk in from the street": start again at the door. */
    | { type: 'RESTART' };

export interface ExperienceSnapshot {
    readonly state: ExperienceState;
    /** Flavours whose assets are ready. */
    readonly loaded: ReadonlySet<FlavourId>;
    /** Flavours whose 3D assets failed, so they show the static render. */
    readonly failed: ReadonlySet<FlavourId>;
    /** False without WebGL 2: every flavour shows its static render. */
    readonly canRender3d: boolean;
    /** True when the visit began on /flavours/{id}, until the visitor walks in from the street. */
    readonly arrivedByDeepLink: boolean;
}

export interface InitialOptions {
    deepLinkFlavour: FlavourId | null;
    hasVisitedThisSession: boolean;
    canRender3d: boolean;
}

export type RenderMode = '3d' | 'static';
