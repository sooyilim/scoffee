import type { CSSProperties, KeyboardEvent } from 'react';
import type { Flavour, FlavourId } from '../config/flavours';
import { STILLS } from '../config/scenes';
import { Beacon } from '../ui/Beacon';

export interface CabinetHotspotsProps {
    flavours: readonly Flavour[];
    disabled: boolean;
    /** The scone that pulses now, so visitors see the scones can be chosen. */
    cued: FlavourId | null;
    onSelect: (flavour: FlavourId) => void;
    /** Hover, focus or press: a hint to start loading that flavour. */
    onIntent: (flavour: FlavourId) => void;
    /** Keeps each button, so the stage can grow the photo out of it and return focus to it. */
    registerHotspot: (flavour: FlavourId, element: HTMLButtonElement | null) => void;
}

/**
 * One button per scone on the cabinet's top shelf, in the brief's order, laid
 * over the still in percentages of its size. Each is centred on its scone, so
 * the 44 px minimum grows it evenly. Left and Right move between them. A
 * beacon pulses on one scone at a time, and that scone breathes, rising a
 * little out of the shelf; both rest while the visitor points at or focuses
 * any scone. Pointed at or focused, a scone lifts towards the visitor under a
 * warm light, its shadow on the shelf below (no frame round it: the owner
 * asked for something that feels touchable, 14 Nov). The lift is a copy of
 * the still's own pixels under the button, faded out at its edges.
 */
export function CabinetHotspots({ flavours, disabled, cued, onSelect, onIntent, registerHotspot }: CabinetHotspotsProps) {
    function moveFocus(event: KeyboardEvent<HTMLDivElement>): void {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.hotspot'));
        const index = buttons.indexOf(event.target as HTMLButtonElement);

        if (step === 0 || index === -1) {
            return;
        }

        event.preventDefault();
        buttons[(index + step + buttons.length) % buttons.length].focus();
    }

    return (
        <div className="hotspots" role="group" aria-label="Scones in the cabinet" onKeyDown={moveFocus}>
            {flavours.map((flavour) => {
                const { hotspot } = flavour;
                // The still, sized and placed so the part under this button shows in it.
                const lift = {
                    '--lift-image': `url(${STILLS.cabinet.src})`,
                    '--lift-size': `${100 / hotspot.width}% ${100 / hotspot.height}%`,
                    '--lift-position': `${(hotspot.x / (1 - hotspot.width)) * 100}% ${(hotspot.y / (1 - hotspot.height)) * 100}%`,
                } as CSSProperties;

                return (
                    <button
                        key={flavour.id}
                        ref={(element) => registerHotspot(flavour.id, element)}
                        type="button"
                        className={flavour.id === cued ? 'hotspot hotspot--cued' : 'hotspot'}
                        style={{
                            left: `${(hotspot.x + hotspot.width / 2) * 100}%`,
                            top: `${(hotspot.y + hotspot.height / 2) * 100}%`,
                            width: `${hotspot.width * 100}%`,
                            height: `${hotspot.height * 100}%`,
                            ...lift,
                        }}
                        disabled={disabled}
                        onClick={() => onSelect(flavour.id)}
                        onPointerEnter={() => onIntent(flavour.id)}
                        onPointerDown={() => onIntent(flavour.id)}
                        onFocus={() => onIntent(flavour.id)}
                    >
                        <span className="hotspot__shadow" aria-hidden="true" />
                        <span className="hotspot__lift" aria-hidden="true" />
                        <span className="hotspot__glow" aria-hidden="true" />
                        <Beacon />
                        <span className="visually-hidden">{flavour.name}</span>
                    </button>
                );
            })}
        </div>
    );
}
