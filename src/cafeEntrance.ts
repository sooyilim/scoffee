import { BELL, CLIPS } from './config/scenes';
import { arrivalProgress, ease, glider, pinnedProgress, scrubTo, wake, whileNearScreen } from './lib/scrollStage';
import { isBellMuted, rememberVisit } from './lib/visitMemory';

/**
 * The way into the café at the foot of the home page (markup and notes in
 * resources/views/home.blade.php): the scroll walks up to the shop and stops
 * at the closed door while night falls round it. A pointer on the door, or on
 * its button, opens it a crack; a click rings the bell and opens it, and the
 * walkthrough then starts inside, at the cabinet, since the door has been
 * opened here. Visitors who ask for less motion get the door already reached,
 * and its links go straight in.
 */

const FULL_MOTION = '(prefers-reduced-motion: no-preference)';

/** Seconds into the door film when the walk reaches the closed door. */
const AT_THE_DOOR = 1.72;

/** Seconds into the door film when the door stands open a crack, the café showing through. */
const DOOR_AJAR = 2.15;

/** One frame of the door film (24 fps), in seconds. */
const DOOR_FRAME = 1 / 24;

/** The share of the door's track the walk takes; the rest holds at the door, with its words. */
const WALK_SHARE = 0.75;

/** How long the screen takes to go dark before the walkthrough opens, in milliseconds. Keep in step with .door__veil. */
const VEIL_MS = 600;

/** Films and sounds start loading once their section is this close to the screen. */
const LOAD_AHEAD = '200% 0px';

export function setUpCafeEntrance(): void {
    const door = document.querySelector<HTMLElement>('[data-door]');
    const stage = door?.querySelector<HTMLElement>('.door__stage');
    const film = door?.querySelector<HTMLVideoElement>('[data-door-film]');

    if (!door || !stage || !film) {
        return;
    }

    const ways = Array.from(door.querySelectorAll<HTMLAnchorElement>('[data-door-open]'));

    if (!window.matchMedia(FULL_MOTION).matches) {
        door.classList.add('is-at-door');
        ways.forEach((way) => way.addEventListener('click', rememberVisit));

        return;
    }

    door.classList.add('is-scrubbed');
    film.poster = film.dataset.streetPoster ?? film.poster;

    let bell: HTMLAudioElement | null = null;

    whenNear(door, () => {
        film.preload = 'auto';
        wake([film]);

        if (BELL) {
            bell = new Audio(BELL.src);
            bell.preload = 'auto';
        }
    });

    const glideWalk = glider();
    const glideCrack = glider(6);
    let pointing = false;
    let opening = false;

    for (const target of [door.querySelector('.door__handle'), ...ways]) {
        target?.addEventListener('pointerenter', () => (pointing = true));
        target?.addEventListener('pointerleave', () => (pointing = false));
        target?.addEventListener('focus', () => (pointing = true));
        target?.addEventListener('blur', () => (pointing = false));
    }

    whileNearScreen(door, (seconds) => {
        if (opening) {
            return;
        }

        const screenHeight = window.innerHeight;
        const walk = glideWalk(pinnedProgress(door, screenHeight), seconds);
        const atTheDoor = walk > WALK_SHARE * 0.96;
        const crack = glideCrack(atTheDoor && pointing ? 1 : 0, seconds);

        stage.style.setProperty('--arrive', ease(arrivalProgress(door, screenHeight)).toFixed(3));
        stage.style.setProperty('--dusk', ease(walk, 0.08, WALK_SHARE).toFixed(3));
        stage.style.setProperty('--glow', ease(walk, 0.3, WALK_SHARE).toFixed(3));
        stage.style.setProperty('--crack', crack.toFixed(3));
        door.classList.toggle('is-at-door', atTheDoor);

        if (film.duration) {
            const moment = AT_THE_DOOR * ease(walk, 0, WALK_SHARE) + (DOOR_AJAR - AT_THE_DOOR) * crack;

            scrubTo(film, moment / film.duration, DOOR_FRAME);
        }
    });

    const open = (event: MouseEvent) => {
        if (opening || isNewTabClick(event) || !(event.currentTarget instanceof HTMLAnchorElement)) {
            return;
        }

        const href = event.currentTarget.href;

        event.preventDefault();
        opening = true;
        rememberVisit();

        if (!film.duration) {
            leave(door, href);

            return;
        }

        door.classList.add('is-opening');
        ringBellAtTheDoor(bell, film.currentTime);
        film.play().catch(() => leave(door, href));

        const nearlyThrough = () => {
            if (film.currentTime >= film.duration - VEIL_MS / 1000) {
                film.removeEventListener('timeupdate', nearlyThrough);
                leave(door, href);
            }
        };

        film.addEventListener('timeupdate', nearlyThrough);
    };

    ways.forEach((way) => way.addEventListener('click', open));

    // Back from the walkthrough, the page can come back as it was left: dark, with the door open.
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            opening = false;
            film.pause();
            door.classList.remove('is-opening', 'is-leaving');
        }
    });
}

/** The bell strikes as the door starts to open, or at once if the pointer has already opened it a crack. */
function ringBellAtTheDoor(bell: HTMLAudioElement | null, filmTime: number): void {
    const bellAt = CLIPS.walkIn?.bellAt;

    if (!bell || !BELL || bellAt === undefined || isBellMuted()) {
        return;
    }

    bell.currentTime = Math.max(0, BELL.strikeAt - Math.max(0.05, bellAt - filmTime));
    bell.play().catch(() => {
        // No sound allowed: the door opens quietly.
    });
}

/** The screen goes dark, then the walkthrough opens. */
function leave(door: HTMLElement, href: string): void {
    door.classList.add('is-leaving');
    window.setTimeout(() => window.location.assign(href), VEIL_MS);
}

/** Clicks meant for a new tab or window keep their own way. */
function isNewTabClick(event: MouseEvent): boolean {
    return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/** Runs once, when an element first comes within reach of the screen. */
function whenNear(element: HTMLElement, callback: () => void): void {
    const observer = new IntersectionObserver(
        ([entry]) => {
            if (entry.isIntersecting) {
                observer.disconnect();
                callback();
            }
        },
        { rootMargin: LOAD_AHEAD },
    );

    observer.observe(element);
}
