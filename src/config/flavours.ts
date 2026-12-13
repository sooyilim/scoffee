import data from '../data/flavours.json';

/**
 * The eight flavours in the brief's order, which is also the cabinet's order.
 * Names, descriptions and ingredients live in src/data/flavours.json so Laravel
 * can read them too; this file adds what only the browser needs.
 */
export const FLAVOUR_IDS = [
    'classic',
    'cranberry',
    'raisin',
    'oreo',
    'earl-grey',
    'matcha-cream-cheese',
    'chocolate-cream-cheese',
    'lemon-coffee',
] as const;

export type FlavourId = (typeof FLAVOUR_IDS)[number];

export interface Ingredient {
    id: string;
    name: string;
}

/** A box on a still, as fractions (0 to 1) of the image's width and height. */
export interface StillBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Flavour {
    id: FlavourId;
    name: string;
    description: string;
    /** What this flavour adds to the shared base dough. */
    extraIngredients: Ingredient[];
    /** The scone and its label on the front-facing cabinet still. */
    hotspot: StillBox;
    /** TODO(placeholder): stands in for the 3D scone and the static render until M4. */
    photo: string;
    /**
     * The whole scone, cut out of its studio photo (the 3D model's image A) with a transparent background, for the
     * strip of flavours along the foot of the product, where it floats (owner, 14 Nov).
     */
    thumbnail: string;
}

/** Every flavour starts from this dough. */
export const BASE_INGREDIENTS: readonly Ingredient[] = data.baseIngredients;

const SHELF_TOP = 0.338;
const SHELF_HEIGHT = 0.215;
const SCONE_WIDTH = 0.114;

/** Left edge of each scone on public/experience/stills/cabinet.jpg. */
const HOTSPOT_LEFT: Record<FlavourId, number> = {
    classic: 0.027,
    cranberry: 0.141,
    raisin: 0.256,
    oreo: 0.375,
    'earl-grey': 0.499,
    'matcha-cream-cheese': 0.624,
    'chocolate-cream-cheese': 0.748,
    'lemon-coffee': 0.856,
};

export function isFlavourId(value: string): value is FlavourId {
    return (FLAVOUR_IDS as readonly string[]).includes(value);
}

export const FLAVOURS: readonly Flavour[] = FLAVOUR_IDS.map((id) => {
    const entry = data.flavours.find((flavour) => flavour.id === id);

    if (!entry) {
        throw new Error(`src/data/flavours.json has no entry for "${id}".`);
    }

    return {
        id,
        name: entry.name,
        description: entry.description,
        extraIngredients: entry.extraIngredients,
        hotspot: { x: HOTSPOT_LEFT[id], y: SHELF_TOP, width: SCONE_WIDTH, height: SHELF_HEIGHT },
        photo: `/experience/photos/${id}.jpg`,
        thumbnail: `/experience/photos/whole/${id}.png`,
    };
});

export function getFlavour(id: FlavourId): Flavour {
    return FLAVOURS[FLAVOUR_IDS.indexOf(id)];
}
