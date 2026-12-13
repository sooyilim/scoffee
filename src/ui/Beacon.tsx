/**
 * The pulsing cue, after resources/reference/pulsing-effect.mov: a solid dot
 * with rings of lamp light that grow out of it and fade, one ring every
 * TIMINGS.beaconPulse. Decorative; its parent places it and decides when it shows.
 */
export function Beacon() {
    return (
        <span className="beacon" aria-hidden="true">
            <span className="beacon__ring" />
            <span className="beacon__ring" />
            <span className="beacon__core" />
        </span>
    );
}
