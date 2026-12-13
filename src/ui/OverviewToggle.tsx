export interface OverviewToggleProps {
    /** "toOverview" at the cabinet, "toCabinet" in the overview, null to hide. */
    direction: 'toOverview' | 'toCabinet' | null;
    /** While the camera moves, the button keeps its focus but does nothing (aria-disabled). */
    disabled: boolean;
    onPress: () => void;
}

const LABELS = {
    toOverview: 'Café overview',
    toCabinet: 'Back to the cabinet',
} as const;

/**
 * One glass button in the top-left corner that goes from the cabinet to the café
 * overview and back. It stays the same element in both places, so a keyboard
 * visitor's focus stays on it through the camera move.
 */
export function OverviewToggle({ direction, disabled, onPress }: OverviewToggleProps) {
    return (
        <button
            type="button"
            className="overview-toggle ui-glass"
            hidden={direction === null}
            aria-disabled={disabled ? 'true' : undefined}
            onClick={() => {
                if (!disabled) {
                    onPress();
                }
            }}
        >
            <svg className="ui-glass__icon" viewBox="0 0 16 16" aria-hidden="true">
                {direction === 'toCabinet' ? <path d="M13 8H3.5M7.5 3.5 3 8l4.5 4.5" /> : <path d="M2 13.5 6.5 4l3 5.5L11.5 7 14 13.5Z" />}
            </svg>
            <span>{direction ? LABELS[direction] : LABELS.toOverview}</span>
        </button>
    );
}
