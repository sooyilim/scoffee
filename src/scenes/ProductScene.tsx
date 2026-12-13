import { useState } from 'react';
import type { Ref } from 'react';
import { BASE_INGREDIENTS, FLAVOURS, type Flavour, type FlavourId } from '../config/flavours';
import { ingredientShapeFor, sconeModelFor, type IngredientShape } from '../config/models';
import type { RenderMode } from '../machine/types';
import { FlavourDetails } from '../ui/FlavourDetails';
import { FlavourSwitcher } from '../ui/FlavourSwitcher';
import { PlaceholderStamp } from '../ui/PlaceholderStamp';
import { SconeViewer, type IngredientLabel, type SconeHandle } from './SconeViewer';

export interface ProductSceneProps {
    /** The flavour on show, or null when none has been opened yet. */
    flavour: Flavour | null;
    renderMode: RenderMode;
    /** False outside the product states: the layer is hidden and out of the tab order. */
    active: boolean;
    /** The switcher works only once the product has settled. */
    canSwitch: boolean;
    onSwitch: (flavour: FlavourId) => void;
    onIntent: (flavour: FlavourId) => void;
    layerRef: Ref<HTMLDivElement>;
    photoRef: Ref<HTMLElement>;
    cardRef: Ref<HTMLDivElement>;
    headingRef: Ref<HTMLHeadingElement>;
    /** The 3D scone, for the timelines to split; null while a photo is on show. */
    sconeRef: Ref<SconeHandle>;
}

/**
 * The open flavour, laid out as a counter at night (layout C, chosen on
 * 12 Nov) over the blurred cabinet: the scone on the left (on top on
 * portrait), its details beside it, and the eight flavours in a strip along
 * the foot. A flavour with a 3D model shows it, split into its layers, with
 * its ingredients floating round it and named; pointing at one in the list
 * finds it on the scone. The others, and any flavour whose model or WebGL
 * fails, show their stand-in photo until their scone arrives. The frames stay
 * mounted for the timelines; only their contents wait for a flavour.
 */
export function ProductScene({ flavour, renderMode, active, canSwitch, onSwitch, onIntent, layerRef, photoRef, cardRef, headingRef, sconeRef }: ProductSceneProps) {
    const [failedModel, setFailedModel] = useState<string | null>(null);
    // Kept with its flavour, so a switch starts with nothing pointed out.
    const [pointing, setPointing] = useState<{ flavour: FlavourId; shape: IngredientShape } | null>(null);
    const model = flavour ? sconeModelFor(flavour.id) : null;
    const showsModel = flavour !== null && model !== null && renderMode === '3d' && failedModel !== model.src;
    const floating = showsModel ? model.ingredients : [];
    const pointed = pointing && pointing.flavour === flavour?.id ? pointing.shape : null;
    const ingredientLabels: IngredientLabel[] = flavour
        ? [...flavour.extraIngredients, ...BASE_INGREDIENTS].flatMap((ingredient) => {
              const shape = ingredientShapeFor(ingredient.id);

              return shape && floating.includes(shape) ? [{ shape, name: ingredient.name }] : [];
          })
        : [];

    return (
        <div ref={layerRef} className="scene scene--product" inert={!active}>
            <div className="product">
                <figure ref={photoRef} className="product__photo">
                    {flavour && model && showsModel && (
                        <SconeViewer
                            key={model.src}
                            file={model}
                            label={`A ${flavour.name} scone, broken open, with its ingredients floating round it.`}
                            ingredientLabels={ingredientLabels}
                            pointed={pointed}
                            active={active}
                            onFailed={() => setFailedModel(model.src)}
                            handleRef={sconeRef}
                        />
                    )}

                    {flavour && !showsModel && (
                        <>
                            <img className="product__image" src={flavour.photo} width={800} height={800} alt={`A ${flavour.name} scone.`} decoding="async" />
                            <figcaption className="product__stamp">
                                <PlaceholderStamp label={renderMode === '3d' ? '3D scone arrives in M5' : 'Static render'} />
                            </figcaption>
                        </>
                    )}
                </figure>

                <div ref={cardRef} className="product__details">
                    {flavour && (
                        <FlavourDetails
                            flavour={flavour}
                            baseIngredients={BASE_INGREDIENTS}
                            floating={floating}
                            pointed={pointed}
                            onPoint={(shape) => setPointing(shape ? { flavour: flavour.id, shape } : null)}
                            headingRef={headingRef}
                        />
                    )}
                </div>

                {flavour && <FlavourSwitcher flavours={FLAVOURS} current={flavour.id} variant="strip" disabled={!canSwitch} onChoose={onSwitch} onIntent={onIntent} />}
            </div>
        </div>
    );
}
