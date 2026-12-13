import type { Flavour, FlavourId } from '../config/flavours';

export interface FlavourSwitcherProps {
    flavours: readonly Flavour[];
    /** The open flavour (variant "strip"), or null on the cabinet. */
    current: FlavourId | null;
    /** "shelf": under the cabinet on narrow screens, to select. "strip": along the foot of the product, to switch. */
    variant: 'shelf' | 'strip';
    disabled: boolean;
    onChoose: (flavour: FlavourId) => void;
    /** Hover, focus or press: a hint to start loading that flavour. */
    onIntent: (flavour: FlavourId) => void;
}

/**
 * The eight flavours as buttons. "strip" runs along the foot of the product,
 * each flavour's whole scone floating over its own soft shadow, bobbing a
 * little out of step with its neighbours; "shelf" is a swipeable row of larger
 * chips under the cabinet on phones.
 *
 * While disabled, the buttons use aria-disabled rather than the disabled
 * attribute, so a button that has focus keeps it through a transition.
 */
export function FlavourSwitcher({ flavours, current, variant, disabled, onChoose, onIntent }: FlavourSwitcherProps) {
    return (
        <nav className={`flavour-switcher flavour-switcher--${variant}`} aria-label="Flavours">
            <ul className="flavour-switcher__list" role="list">
                {flavours.map((flavour) => {
                    const isCurrent = flavour.id === current;

                    return (
                        <li key={flavour.id} className="flavour-switcher__item">
                            <button
                                type="button"
                                className="flavour-switcher__chip"
                                aria-current={isCurrent ? 'true' : undefined}
                                aria-disabled={disabled ? 'true' : undefined}
                                onClick={() => {
                                    if (!disabled && !isCurrent) {
                                        onChoose(flavour.id);
                                    }
                                }}
                                onPointerEnter={() => onIntent(flavour.id)}
                                onPointerDown={() => onIntent(flavour.id)}
                                onFocus={() => onIntent(flavour.id)}
                            >
                                {variant === 'strip' && (
                                    <span className="flavour-switcher__float" aria-hidden="true">
                                        <img className="flavour-switcher__thumb" src={flavour.thumbnail} width={144} height={144} alt="" decoding="async" />
                                    </span>
                                )}
                                {flavour.name}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
