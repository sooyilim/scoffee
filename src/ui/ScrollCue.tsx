import { isCoarsePointer } from '../lib/capabilities';

export interface ScrollCueProps {
    /** Shown with the door cue, once the storefront has rested a moment. */
    visible: boolean;
}

/**
 * A small glass label low on the storefront: scrolling, or a swipe up on a
 * touch screen, walks in. Hidden from screen readers, which are offered the door.
 */
export function ScrollCue({ visible }: ScrollCueProps) {
    return (
        <p className={visible ? 'scroll-cue scroll-cue--visible' : 'scroll-cue'} aria-hidden="true">
            <span>{isCoarsePointer() ? 'Swipe up to walk in' : 'Scroll to walk in'}</span>
            <svg className="scroll-cue__icon" viewBox="0 0 16 16">
                <path d="M4 6.5 8 10.5l4-4" />
            </svg>
        </p>
    );
}
