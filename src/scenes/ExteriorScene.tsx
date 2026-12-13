import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, Ref } from 'react';
import { CLIPS, DOOR, LOOP_STILL_PATCHES, STILLS } from '../config/scenes';
import { isCoarsePointer } from '../lib/capabilities';
import type { Rect } from '../lib/coverRect';
import { DoorCue } from '../ui/DoorCue';
import { ScrollCue } from '../ui/ScrollCue';
import { sourceFor } from './clipPlayback';
import { rectStyle } from './layout';

/**
 * How far the storefront drifts against the pointer (a share of the screen), how
 * much it leans in while the pointer is over it, and how quickly it follows.
 * Kept small, so the door clip takes over from it without a visible jump.
 */
const PARALLAX_SHARE = 0.005;
const PARALLAX_LEAN = 1.012;
const PARALLAX_FOLLOW = 0.9;

export interface ExteriorSceneProps {
    rect: Rect;
    /** True while the storefront is the scene: the loop plays, the door can be opened (or scrolled towards) and the pointer is followed. */
    active: boolean;
    cueVisible: boolean;
    reducedMotion: boolean;
    onOpenDoor: () => void;
    layerRef: Ref<HTMLDivElement>;
    doorRef: Ref<HTMLButtonElement>;
}

/**
 * The storefront: the still (which matches the server's first frame), the
 * breeze loop over it once it plays, the chalkboard from the still laid over the
 * loop where the loop garbles it, the door, and a cue that scrolling walks in. A
 * fine pointer makes the storefront drift a little and warms the light where it points.
 */
export function ExteriorScene({ rect, active, cueVisible, reducedMotion, onOpenDoor, layerRef, doorRef }: ExteriorSceneProps) {
    const loopRef = useRef<HTMLVideoElement>(null);
    const parallaxRef = useRef<HTMLDivElement>(null);
    const lightRef = useRef<HTMLDivElement>(null);
    const [loopPlaying, setLoopPlaying] = useState(false);
    const playsLoop = CLIPS.exteriorLoop !== null && !reducedMotion;
    const followsPointer = active && !reducedMotion && !isCoarsePointer();

    // The loop plays only while the storefront is on screen and the tab is visible.
    useEffect(() => {
        const loop = loopRef.current;

        if (!loop) {
            return;
        }

        const sync = (): void => {
            if (active && document.visibilityState === 'visible') {
                loop.play().catch(() => setLoopPlaying(false));
            } else {
                loop.pause();
            }
        };

        sync();
        document.addEventListener('visibilitychange', sync);

        return () => document.removeEventListener('visibilitychange', sync);
    }, [active, playsLoop]);

    useEffect(() => {
        if (!followsPointer && parallaxRef.current) {
            gsap.to(parallaxRef.current, { x: 0, y: 0, scale: 1, duration: PARALLAX_FOLLOW });
        }
    }, [followsPointer]);

    function follow(event: PointerEvent<HTMLDivElement>): void {
        if (!followsPointer || event.pointerType !== 'mouse') {
            return;
        }

        const bounds = event.currentTarget.getBoundingClientRect();
        const offsetX = event.clientX / bounds.width - 0.5;
        const offsetY = event.clientY / bounds.height - 0.5;

        gsap.to(parallaxRef.current, {
            x: -offsetX * bounds.width * PARALLAX_SHARE,
            y: -offsetY * bounds.height * PARALLAX_SHARE,
            scale: PARALLAX_LEAN,
            duration: PARALLAX_FOLLOW,
            ease: 'power2.out',
            overwrite: 'auto',
        });

        lightRef.current?.style.setProperty('--light-x', `${event.clientX}px`);
        lightRef.current?.style.setProperty('--light-y', `${event.clientY}px`);
    }

    return (
        <div ref={layerRef} className="scene scene--exterior" inert={!active} onPointerMove={follow}>
            <div ref={parallaxRef} className="scene__parallax">
                <div className="still-box" style={rectStyle(rect)}>
                    <img className="still-box__image" src={STILLS.exterior.src} width={STILLS.exterior.width} height={STILLS.exterior.height} alt={STILLS.exterior.alt} fetchPriority="high" />

                    {playsLoop && CLIPS.exteriorLoop && (
                        <div className={loopPlaying ? 'exterior-loop exterior-loop--playing' : 'exterior-loop'} aria-hidden="true">
                            <video
                                ref={loopRef}
                                className="still-box__image"
                                src={sourceFor(CLIPS.exteriorLoop)}
                                muted
                                loop
                                playsInline
                                preload="auto"
                                disablePictureInPicture
                                onPlaying={() => setLoopPlaying(true)}
                            />
                            {LOOP_STILL_PATCHES.map((patch) => (
                                <img
                                    key={`${patch.x}-${patch.y}`}
                                    className="still-box__image exterior-loop__patch"
                                    src={STILLS.exterior.src}
                                    alt=""
                                    style={{
                                        clipPath: `inset(${patch.y * 100}% ${(1 - patch.x - patch.width) * 100}% ${(1 - patch.y - patch.height) * 100}% ${patch.x * 100}%)`,
                                    }}
                                />
                            ))}
                        </div>
                    )}

                    <DoorCue ref={doorRef} box={DOOR} cueVisible={cueVisible} disabled={!active} onOpen={onOpenDoor} />
                </div>
            </div>

            {followsPointer && <div ref={lightRef} className="exterior-light" aria-hidden="true" />}

            <ScrollCue visible={active && cueVisible} />
        </div>
    );
}
