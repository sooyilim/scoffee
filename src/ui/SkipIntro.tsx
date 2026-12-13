export interface SkipIntroProps {
    visible: boolean;
    onSkip: () => void;
}

/** A glass pill in the bottom-right corner that jumps straight to the cabinet. */
export function SkipIntro({ visible, onSkip }: SkipIntroProps) {
    return (
        <button type="button" className="skip-intro ui-glass" hidden={!visible} onClick={onSkip}>
            <span>Skip intro</span>
            <svg className="ui-glass__icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3.5 3.5 8 8l-4.5 4.5M8.5 3.5 13 8l-4.5 4.5" />
            </svg>
        </button>
    );
}
