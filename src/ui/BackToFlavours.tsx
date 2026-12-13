import type { Ref } from 'react';

export interface BackToFlavoursProps {
    visible: boolean;
    onBack: () => void;
    /** On a deep-link visit: also offer "Walk in from the street". */
    onWalkIn: (() => void) | null;
    ref?: Ref<HTMLButtonElement>;
}

/**
 * The way back to the cabinet, in the top-left corner of the product. A visitor
 * who arrived by deep link also gets a quieter way to start at the door.
 */
export function BackToFlavours({ visible, onBack, onWalkIn, ref }: BackToFlavoursProps) {
    return (
        <nav className="back-to-flavours" hidden={!visible} aria-label="Product">
            <button ref={ref} type="button" className="back-to-flavours__back ui-glass" onClick={onBack}>
                <svg className="ui-glass__icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M13 8H3.5M7.5 3.5 3 8l4.5 4.5" />
                </svg>
                <span>All flavours</span>
            </button>
            {onWalkIn && (
                <button type="button" className="back-to-flavours__walk-in" onClick={onWalkIn}>
                    Walk in from the street
                </button>
            )}
        </nav>
    );
}
