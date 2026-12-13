export interface SoundToggleProps {
    muted: boolean;
    onToggle: () => void;
}

/** A small glass switch in the top-right corner for the shop bell. The choice is remembered. */
export function SoundToggle({ muted, onToggle }: SoundToggleProps) {
    return (
        <button type="button" className="sound-toggle ui-glass" aria-pressed={!muted} onClick={onToggle}>
            <svg className="ui-glass__icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 6v4h2.5L8.5 13V3L5 6Z" />
                {muted ? <path d="m11 6 3 4m0-4-3 4" /> : <path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6 6 0 0 1 0 9" />}
            </svg>
            <span>Sound</span>
        </button>
    );
}
