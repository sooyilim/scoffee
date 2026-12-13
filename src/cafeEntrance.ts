import { BELL, CLIPS } from './config/scenes';
import { doorwayAt, doorwayPath } from './lib/archDoorway';
import { arrivalProgress, ease, glider, pinnedProgress, scrubTo, wake, whileNearScreen } from './lib/scrollStage';
import { isBellMuted, rememberVisit } from './lib/visitMemory';

/**
 * The way into the café at the foot of the home page, two of the three ways
 * being tried (TODO(trial), src/cafeEntranceTrial.ts; markup and notes in
 * resources/views/home.blade.php):
 *
 * - The door (A): the scroll walks up to the shop and stops at the closed
 *   door while night falls round it. A pointer on the door, or on its button,
 *   opens it a crack; a click rings the bell and opens it, and the walkthrough
 *   then starts inside, at the cabinet, since the door has been opened here.
 * - The arch (B): the scroll walks through an arched doorway cut into the
 *   paper (src/lib/archDoorway.ts); a click walks the rest of the way at once.
 *
 * Visitors who ask for less motion get the door already reached, or the arch
 * standing in the paper, and their links go straight in.
 */

const FULL_MOTION = '(prefers-reduced-motion: no-preference)';

/** Upright screens put the arch's words above and below it. Keep in step with the media query in src/styles/home.css. */
const UPRIGHT = '(max-width: 700px)';

/** Seconds into the door film when the walk reaches the closed door. */
const AT_THE_DOOR = 1.72;

/** Seconds into the door film when the door stands open a crack, the café showing through. */
const DOOR_AJAR = 2.15;

/** One frame of the door film (24 fps), in seconds. */
const DOOR_FRAME = 1 / 24;

/** The share of the door's track the walk takes; the rest holds at the door, with its words. */
const WALK_SHARE = 0.75;

/** The share of the arch's track the walk through it takes; the rest holds inside. */
const ARCH_WALK = [0.04, 0.86] as const;

/** A click on the arch walks the rest of the way in this long, in seconds. */
const ARCH_RUSH = 0.9;

/** How long the screen takes to go dark before the walkthrough opens, in milliseconds. Keep in step with .door__veil. */
const VEIL_MS = 600;

/** Films and sounds start loading once their section is this close to the screen. */
const LOAD_AHEAD = '200% 0px';

export function setUpCafeEntrance(): void {
    setUpDoor();
    setUpArch();
}

function setUpDoor(): void {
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

function setUpArch(): void {
    const arch = document.querySelector<HTMLElement>('[data-arch]');
    const stage = arch?.querySelector<HTMLElement>('.arch__stage');
    const doorway = arch?.querySelector<HTMLAnchorElement>('[data-arch-window]');

    if (!arch || !stage || !doorway) {
        return;
    }

    const ways = [doorway, ...Array.from(arch.querySelectorAll<HTMLAnchorElement>('[data-arch-open]'))];
    const upright = window.matchMedia(UPRIGHT);
    let hovering = false;

    const place = (grow: number) => {
        const screen = { width: stage.clientWidth, height: stage.clientHeight };

        if (!screen.width || !screen.height) {
            return;
        }

        const shape = doorwayAt(screen, grow, upright.matches);

        doorway.style.clipPath = `path('${doorwayPath(shape)}')`;
        stage.style.setProperty('--ax', `${shape.x.toFixed(1)}px`);
        stage.style.setProperty('--ay', `${shape.y.toFixed(1)}px`);
        stage.style.setProperty('--aw', `${shape.width.toFixed(1)}px`);
        stage.style.setProperty('--ah', `${shape.height.toFixed(1)}px`);
        stage.style.setProperty('--origin-x', `${shape.pivotX.toFixed(1)}px`);
        stage.style.setProperty('--origin-y', `${shape.pivotY.toFixed(1)}px`);
        stage.style.setProperty('--open', grow.toFixed(4));
        // The café lies further off than the wall: it comes nearer more slowly than the doorway does.
        stage.style.setProperty('--view-scale', (1.3 - 0.3 * grow).toFixed(4));
        stage.classList.toggle('is-hovered', grow < 0.9 && hovering);
        arch.classList.toggle('is-inside', grow > 0.97);
    };

    doorway.addEventListener('pointerenter', () => (hovering = true));
    doorway.addEventListener('pointerleave', () => (hovering = false));

    if (!window.matchMedia(FULL_MOTION).matches) {
        arch.classList.add('is-still');
        ways.forEach((way) => way.addEventListener('click', rememberVisit));
        whileNearScreen(arch, () => place(0));

        return;
    }

    arch.classList.add('is-scrubbed');

    const glide = glider();
    let rush: { from: number; seconds: number; href: string } | null = null;
    let shown = 0;

    whileNearScreen(arch, (seconds) => {
        if (rush) {
            rush.seconds += seconds;

            const share = Math.min(1, rush.seconds / ARCH_RUSH);

            shown = rush.from + (1 - rush.from) * share ** 2;
            place(shown);

            if (share === 1 && !arch.classList.contains('is-leaving')) {
                leave(arch, rush.href);
            }

            return;
        }

        shown = glide(ease(pinnedProgress(arch, window.innerHeight), ...ARCH_WALK), seconds);
        place(shown);
    });

    ways.forEach((way) =>
        way.addEventListener('click', (event) => {
            if (rush || isNewTabClick(event)) {
                return;
            }

            event.preventDefault();
            rememberVisit();
            rush = { from: shown, seconds: 0, href: way.href };
        }),
    );

    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            rush = null;
            arch.classList.remove('is-leaving');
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
function leave(section: HTMLElement, href: string): void {
    section.classList.add('is-leaving');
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
