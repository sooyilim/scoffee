const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
/** How much of the ring the arc covers while it turns, when the size is unknown. */
const INDETERMINATE_SHARE = 0.28;

export interface LoaderProps {
    visible: boolean;
    /** What is loading, e.g. "Preparing Earl Grey". */
    label: string;
    /** 0 to 1, or null when the size is unknown. */
    progress: number | null;
}

/**
 * A centred glass panel with a thin progress ring and a label. The live region
 * stays mounted and the panel is inserted into it, so screen readers announce
 * the label each time loading starts; the percentage is visual only.
 */
export function Loader({ visible, label, progress }: LoaderProps) {
    const isDeterminate = progress !== null;
    const share = isDeterminate ? Math.min(Math.max(progress, 0), 1) : INDETERMINATE_SHARE;

    return (
        <div className="loader" role="status" aria-live="polite">
            {visible && (
                <div className={isDeterminate ? 'loader__panel' : 'loader__panel loader__panel--indeterminate'}>
                    <svg className="loader__ring" viewBox="0 0 48 48" aria-hidden="true">
                        <circle className="loader__track" cx="24" cy="24" r={RING_RADIUS} />
                        <circle
                            className="loader__arc"
                            cx="24"
                            cy="24"
                            r={RING_RADIUS}
                            transform="rotate(-90 24 24)"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={RING_CIRCUMFERENCE * (1 - share)}
                        />
                    </svg>
                    <p className="loader__label">{label}</p>
                    {isDeterminate && (
                        <p className="loader__percent" aria-hidden="true">
                            {Math.round(share * 100)}%
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
