import type { FlavourId } from './flavours';

/**
 * The 3D scone for each flavour that has one. Flavours without a model keep
 * their stand-in photo until their scone arrives (M5). Each model has three
 * layers and an "explode" animation; see PLAN.md section 9, M4.
 */

/**
 * The ingredients that float round a scone, each one on the flavour's card:
 * flour, egg, whipping cream and (Anchor) butter round every scone, and each
 * flavour's own: Earl Grey tea, cranberries, raisins, Oreo cookies, matcha,
 * cream cheese, chocolate, chocolate chips, lemon, coffee. Until their models
 * arrive (PLAN.md 10.8), the viewer draws stand-in shapes for them.
 */
export type IngredientShape =
    | 'flour'
    | 'egg'
    | 'cream'
    | 'butter'
    | 'tea'
    | 'cranberries'
    | 'raisins'
    | 'cookies'
    | 'matcha'
    | 'cream-cheese'
    | 'chocolate'
    | 'chocolate-chips'
    | 'lemon'
    | 'coffee';

export interface SconeModelFile {
    src: string;
    /** File size in bytes, against the 2.5 MB budget per scone. */
    bytes: number;
    ingredients: readonly IngredientShape[];
}

/** Which floating ingredient stands for each ingredient on the flavour's list, by the list's ingredient id. */
const SHAPE_FOR_INGREDIENT: Partial<Record<string, IngredientShape>> = {
    flour: 'flour',
    egg: 'egg',
    'whipping-cream': 'cream',
    butter: 'butter',
    'earl-grey-tea': 'tea',
    cranberries: 'cranberries',
    raisins: 'raisins',
    'oreo-cookies': 'cookies',
    matcha: 'matcha',
    'cream-cheese': 'cream-cheese',
    chocolate: 'chocolate',
    'chocolate-chips': 'chocolate-chips',
    lemon: 'lemon',
    coffee: 'coffee',
};

const SCONE_MODELS: Partial<Record<FlavourId, SconeModelFile>> = {
    classic: { src: '/experience/models/classic.glb', bytes: 1_447_008, ingredients: ['flour', 'egg', 'cream', 'butter'] },
    cranberry: { src: '/experience/models/cranberry-rodin.glb', bytes: 1_764_232, ingredients: ['flour', 'egg', 'cream', 'butter', 'cranberries'] },
    raisin: { src: '/experience/models/raisin-rodin.glb', bytes: 1_811_200, ingredients: ['flour', 'egg', 'cream', 'butter', 'raisins'] },
    oreo: { src: '/experience/models/oreo.glb', bytes: 2_528_616, ingredients: ['flour', 'egg', 'cream', 'butter', 'cookies'] },
    'earl-grey': { src: '/experience/models/earl-grey.glb', bytes: 2_329_708, ingredients: ['flour', 'egg', 'cream', 'butter', 'tea'] },
    'matcha-cream-cheese': {
        src: '/experience/models/matcha-cream-cheese.glb',
        bytes: 1_672_168,
        ingredients: ['flour', 'egg', 'cream', 'butter', 'matcha', 'cream-cheese', 'cranberries'],
    },
    'chocolate-cream-cheese': {
        src: '/experience/models/chocolate-cream-cheese.glb',
        bytes: 1_617_696,
        ingredients: ['flour', 'egg', 'cream', 'butter', 'cream-cheese', 'chocolate', 'chocolate-chips'],
    },
    'lemon-coffee': { src: '/experience/models/lemon-coffee.glb', bytes: 2_079_820, ingredients: ['flour', 'egg', 'cream', 'butter', 'lemon', 'coffee'] },
};

export function sconeModelFor(flavour: FlavourId): SconeModelFile | null {
    return SCONE_MODELS[flavour] ?? null;
}

/** The floating ingredient that stands for an ingredient on the list, or null if none does. */
export function ingredientShapeFor(ingredientId: string): IngredientShape | null {
    return SHAPE_FOR_INGREDIENT[ingredientId] ?? null;
}
