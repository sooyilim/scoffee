export interface PlaceholderStampProps {
    /** What the placeholder stands in for, e.g. "3D scone arrives in M4". */
    label: string;
}

/**
 * Marks anything that is not final art or confirmed copy. A paper chip with a
 * dashed ink border, so it reads over dark stills and over parchment alike.
 */
export function PlaceholderStamp({ label }: PlaceholderStampProps) {
    return (
        <span className="placeholder-stamp">
            <span className="placeholder-stamp__kind">Placeholder</span>
            {' · '}
            {label}
        </span>
    );
}
