import { isFlavourId, type FlavourId } from '../config/flavours';
import type { ExperienceState } from './types';

/**
 * The address bar mirrors the experience: /flavours/{id} while a flavour is
 * open or opening, / everywhere else. These helpers are pure; the hook in
 * useExperience.ts applies them to window.history.
 */

const FLAVOUR_PATH = /^\/flavours\/([a-z-]+)\/?$/;

/** Marks history entries this app pushed, so Back can tell them from the visitor's own. */
export const HISTORY_MARKER = 'scoffee:flavour';

export function pathForFlavour(flavour: FlavourId): string {
    return `/flavours/${flavour}`;
}

export function pathForState(state: ExperienceState): string {
    switch (state.name) {
        case 'zooming':
        case 'loading':
        case 'revealing':
        case 'product':
        case 'switching':
            return pathForFlavour(state.flavour);
        default:
            return '/';
    }
}

export function flavourFromPath(pathname: string): FlavourId | null {
    const match = FLAVOUR_PATH.exec(pathname);

    return match && isFlavourId(match[1]) ? match[1] : null;
}
