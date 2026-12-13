import { describe, expect, it } from 'vitest';
import { FLAVOUR_IDS, type FlavourId } from '../config/flavours';
import { flavourFromPath, pathForFlavour, pathForState } from './history';
import type { ExperienceState, StateName } from './types';

const EARL_GREY: FlavourId = 'earl-grey';
const OREO: FlavourId = 'oreo';

/** Each state with the address the bar should show in it. The switch runs from Oreo to Earl Grey. */
const PATHS: Record<StateName, { state: ExperienceState; path: string }> = {
    exterior: { state: { name: 'exterior' }, path: '/' },
    entering: { state: { name: 'entering' }, path: '/' },
    cabinet: { state: { name: 'cabinet', focusFlavour: EARL_GREY }, path: '/' },
    toOverview: { state: { name: 'toOverview' }, path: '/' },
    overview: { state: { name: 'overview' }, path: '/' },
    toCabinet: { state: { name: 'toCabinet' }, path: '/' },
    zooming: { state: { name: 'zooming', flavour: EARL_GREY }, path: '/flavours/earl-grey' },
    loading: { state: { name: 'loading', flavour: EARL_GREY }, path: '/flavours/earl-grey' },
    revealing: { state: { name: 'revealing', flavour: EARL_GREY }, path: '/flavours/earl-grey' },
    product: { state: { name: 'product', flavour: EARL_GREY }, path: '/flavours/earl-grey' },
    switching: { state: { name: 'switching', from: OREO, flavour: EARL_GREY }, path: '/flavours/earl-grey' },
    returning: { state: { name: 'returning', flavour: EARL_GREY }, path: '/' },
};

describe('pathForState', () => {
    it.each(Object.entries(PATHS).map(([name, entry]) => ({ name, ...entry })))('shows $path while $name', ({ state, path }) => {
        expect(pathForState(state)).toBe(path);
    });
});

describe('pathForFlavour', () => {
    it('writes a flavour under /flavours by its id', () => {
        expect(pathForFlavour('matcha-cream-cheese')).toBe('/flavours/matcha-cream-cheese');
    });
});

describe('flavourFromPath', () => {
    it('reads every flavour back from the path written for it', () => {
        const flavours = FLAVOUR_IDS.map((id) => flavourFromPath(pathForFlavour(id)));

        expect(flavours).toEqual([...FLAVOUR_IDS]);
    });

    it.each([
        { path: '/flavours/classic', flavour: 'classic' },
        { path: '/flavours/earl-grey', flavour: 'earl-grey' },
        { path: '/flavours/chocolate-cream-cheese', flavour: 'chocolate-cream-cheese' },
        { path: '/flavours/lemon-coffee/', flavour: 'lemon-coffee' },
    ])('reads $flavour from $path', ({ path, flavour }) => {
        expect(flavourFromPath(path)).toBe(flavour);
    });

    it.each([
        { reason: 'the home page', path: '/' },
        { reason: 'an empty path', path: '' },
        { reason: 'the flavours folder', path: '/flavours' },
        { reason: 'the flavours folder with a slash', path: '/flavours/' },
        { reason: 'an unknown flavour', path: '/flavours/blueberry' },
        { reason: 'an Object prototype name', path: '/flavours/constructor' },
        { reason: 'an id with an underscore', path: '/flavours/earl_grey' },
        { reason: 'an id in uppercase', path: '/flavours/Earl-Grey' },
        { reason: 'a folder in uppercase', path: '/Flavours/earl-grey' },
        { reason: 'a singular folder', path: '/flavour/earl-grey' },
        { reason: 'an extra segment', path: '/flavours/earl-grey/card' },
        { reason: 'a doubled trailing slash', path: '/flavours/earl-grey//' },
        { reason: 'a prefix before the folder', path: '/shop/flavours/earl-grey' },
        { reason: 'a missing leading slash', path: 'flavours/earl-grey' },
    ])('finds no flavour in $reason ($path)', ({ path }) => {
        expect(flavourFromPath(path)).toBeNull();
    });

    it.each(['/flavours/oreo?from=instagram', '/flavours/oreo#card'])('expects a bare pathname, so finds no flavour in %s', (path) => {
        expect(flavourFromPath(path)).toBeNull();
    });
});
