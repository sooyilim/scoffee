import { useState } from 'react';
import { getFlavour } from './config/flavours';
import { sconeModelFor } from './config/models';
import { BELL, CLIPS } from './config/scenes';
import { setMuted, useMuted } from './lib/bell';
import { flavourOf, isIntro, isOverviewState, isProductState, renderModeFor } from './machine/experience';
import type { ExperienceSnapshot, ExperienceState } from './machine/types';
import { useExperience } from './machine/useExperience';
import type { PanoramaStatus } from './scenes/PanoramaScene';
import { Stage } from './scenes/Stage';
import { BackToFlavours } from './ui/BackToFlavours';
import { FindUs } from './ui/FindUs';
import { Loader } from './ui/Loader';
import { OverviewToggle } from './ui/OverviewToggle';
import { PlaceholderStamp } from './ui/PlaceholderStamp';
import { SkipIntro } from './ui/SkipIntro';
import { SoundToggle } from './ui/SoundToggle';

/**
 * The owner has the way back from a flavour (with its offer to walk in from
 * the street), the sound switch and Find us off for now (14 Nov). Escape and
 * the browser's back button still leave a flavour. True brings them back.
 */
const SHOWS_CORNER_CONTROLS = false;

/**
 * The walkthrough: the stage of scenes, and the controls over it. Skip intro
 * during the walk-in, the way to the café overview and back, the way back from
 * a flavour, the bell's sound switch, Find us at all times, the loader, and a
 * live region that names each scene for screen readers.
 */
export function Experience() {
    const controls = useExperience();
    const { snapshot, dispatch, requestBack, reducedMotion } = controls;
    const { state } = snapshot;
    const [panoramaStatus, setPanoramaStatus] = useState<PanoramaStatus>('idle');
    const fallbackNote = fallbackNoteFor(snapshot, reducedMotion, panoramaStatus);
    // Asked for the overview before the 360° view had loaded: the move waits for it.
    const isPreparingOverview = state.name === 'toOverview' && (panoramaStatus === 'idle' || panoramaStatus === 'loading');
    const muted = useMuted();

    return (
        <>
            <Stage controls={controls} onPanoramaStatus={setPanoramaStatus} />

            {fallbackNote && (
                <div className="stage-stamp">
                    <PlaceholderStamp label={fallbackNote} />
                </div>
            )}

            <SkipIntro visible={isIntro(state)} onSkip={() => dispatch({ type: 'SKIP_INTRO' })} />
            <OverviewToggle
                direction={overviewDirectionFor(state)}
                disabled={state.name === 'toCabinet'}
                onPress={() => (state.name === 'cabinet' ? dispatch({ type: 'SHOW_OVERVIEW' }) : requestBack())}
            />
            {SHOWS_CORNER_CONTROLS && BELL && <SoundToggle muted={muted} onToggle={() => setMuted(!muted)} />}
            {SHOWS_CORNER_CONTROLS && (
                <BackToFlavours
                    visible={isProductState(state)}
                    onBack={requestBack}
                    // Restart is accepted only once the product has settled, so the offer waits until then.
                    onWalkIn={snapshot.arrivedByDeepLink && state.name === 'product' ? () => dispatch({ type: 'RESTART' }) : null}
                />
            )}
            {SHOWS_CORNER_CONTROLS && <FindUs />}
            <Loader visible={state.name === 'loading' || isPreparingOverview} label={loaderLabelFor(state, isPreparingOverview)} progress={null} />

            <p className="visually-hidden" aria-live="polite">
                {announcementFor(state)}
            </p>
        </>
    );
}

/** Where the overview button leads from here, or null where it is hidden. */
function overviewDirectionFor(state: ExperienceState): 'toOverview' | 'toCabinet' | null {
    if (state.name === 'cabinet') {
        return 'toOverview';
    }

    return isOverviewState(state) || state.name === 'toCabinet' ? 'toCabinet' : null;
}

/**
 * Marks what stands in for footage or views that are not final yet. In the
 * overview, that is only the doorway view, when the 360° view cannot show; at
 * a 3D scone, the shapes standing in for its ingredients. A photo standing in for
 * a scone carries its own mark.
 */
function fallbackNoteFor(snapshot: ExperienceSnapshot, reducedMotion: boolean, panoramaStatus: PanoramaStatus): string | null {
    const { state } = snapshot;

    switch (state.name) {
        case 'entering':
            return CLIPS.walkIn && !reducedMotion ? 'First takes · not final' : 'Image fallback · clips not delivered';
        case 'toOverview':
            return panoramaStatus === 'failed' && CLIPS.toOverview && !reducedMotion ? 'First takes · not final' : null;
        case 'overview':
            return panoramaStatus === 'failed' ? 'Doorway view stands in for the café overview' : null;
        case 'revealing':
        case 'product':
            return sconeModelFor(state.flavour) && renderModeFor(snapshot, state.flavour) === '3d' ? 'Stand-in ingredients' : null;
        default:
            return null;
    }
}

/** What the loader says it is waiting for. */
function loaderLabelFor(state: ExperienceState, isPreparingOverview: boolean): string {
    const flavour = flavourOf(state);

    if (isPreparingOverview) {
        return 'Preparing the café';
    }

    return flavour ? `Preparing ${getFlavour(flavour).name}` : '';
}

/**
 * What the live region says on arriving in each scene. Loading is announced by
 * the loader, and the product by moving focus to the card's heading.
 */
function announcementFor(state: ExperienceState): string {
    switch (state.name) {
        case 'exterior':
            return 'Outside scoffee. Open the door, or scroll down, to walk in.';
        case 'entering':
            return 'Walking in.';
        case 'toOverview':
            return 'Looking around the café.';
        case 'overview':
            return 'Inside the café. Go back to the cabinet to choose a scone.';
        case 'toCabinet':
            return 'Back to the pastry cabinet.';
        case 'cabinet':
            return 'The pastry cabinet. Choose one of eight scones.';
        case 'zooming':
            return `A closer look at ${getFlavour(state.flavour).name}.`;
        case 'switching':
            return `Switching to ${getFlavour(state.flavour).name}.`;
        case 'returning':
            return 'Back to the cabinet.';
        default:
            return '';
    }
}
