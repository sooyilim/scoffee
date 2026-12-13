import { useId } from 'react';
import type { Ref } from 'react';
import { FLAVOUR_IDS, type Flavour, type Ingredient } from '../config/flavours';
import { ingredientShapeFor, type IngredientShape } from '../config/models';

export interface FlavourDetailsProps {
    flavour: Flavour;
    baseIngredients: readonly Ingredient[];
    /** The ingredients floating round the 3D scone, which the list can point out; empty while a photo stands in. */
    floating: readonly IngredientShape[];
    /** The one being pointed out, or null. */
    pointed: IngredientShape | null;
    onPoint: (shape: IngredientShape | null) => void;
    /** The flavour name. Focus moves here when the product appears (it has tabIndex -1). */
    headingRef?: Ref<HTMLHeadingElement>;
}

/**
 * The open flavour beside its scone, set in light type straight over the
 * blurred cabinet, as on a counter at night (layout C, chosen on 12 Nov): its
 * place in the cabinet, its name, the menu's description, then what goes in,
 * the flavour's own ingredients first. Pointing at an ingredient that floats
 * round the 3D scone (hovering, focusing or tapping it) makes it grow there
 * and lights up its name. No prices, no icons.
 */
export function FlavourDetails({ flavour, baseIngredients, floating, pointed, onPoint, headingRef }: FlavourDetailsProps) {
    const id = useId();
    const headingId = `${id}-name`;
    const recipeHeadingId = `${id}-recipe`;
    const pointHintId = `${id}-point`;
    const number = String(FLAVOUR_IDS.indexOf(flavour.id) + 1).padStart(2, '0');
    const ingredients = [
        ...flavour.extraIngredients.map((ingredient) => ({ ingredient, isFlavourExtra: true })),
        ...baseIngredients.map((ingredient) => ({ ingredient, isFlavourExtra: false })),
    ];

    return (
        <article className="flavour-details" data-flavour={flavour.id} aria-labelledby={headingId}>
            <p className="flavour-details__place">In the cabinet · No. {number}</p>
            <h2 ref={headingRef} id={headingId} className="flavour-details__name" tabIndex={-1}>
                {flavour.name}
            </h2>
            <p className="flavour-details__description">{flavour.description}</p>

            <section className="flavour-details__recipe" aria-labelledby={recipeHeadingId}>
                <h3 id={recipeHeadingId} className="flavour-details__heading">
                    What goes in
                </h3>
                <p id={pointHintId} className="ui-visually-hidden">
                    Shows where it floats round the scone.
                </p>
                <ul className="flavour-details__list" role="list">
                    {ingredients.map(({ ingredient, isFlavourExtra }) => {
                        const shape = ingredientShapeFor(ingredient.id);
                        const className = ['flavour-details__item', isFlavourExtra && 'flavour-details__item--extra'].filter(Boolean).join(' ');

                        return (
                            <li key={`${isFlavourExtra ? 'extra' : 'base'}-${ingredient.id}`} className={className}>
                                {shape && floating.includes(shape) ? (
                                    <button
                                        type="button"
                                        className={shape === pointed ? 'flavour-details__point flavour-details__point--pointed' : 'flavour-details__point'}
                                        aria-describedby={pointHintId}
                                        onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(shape)}
                                        onPointerLeave={(event) => event.pointerType === 'mouse' && onPoint(null)}
                                        onFocus={() => onPoint(shape)}
                                        onBlur={() => onPoint(null)}
                                        onClick={() => onPoint(shape)}
                                    >
                                        <span className="flavour-details__ingredient">{ingredient.name}</span>
                                        <span className="flavour-details__marker" aria-hidden="true" />
                                    </button>
                                ) : (
                                    <span className="flavour-details__ingredient flavour-details__ingredient--plain">{ingredient.name}</span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </section>
        </article>
    );
}
