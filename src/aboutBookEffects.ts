import { gsap } from 'gsap';
import type { BookEffects, BookView } from './aboutBook';
import { pagesInSpread } from './lib/flipBook';
import { bendAngles, castShadows, developFilter, paperShading, peelLift, sheenPositions } from './lib/pageEffects';

/**
 * Effects layered over the About book's page turns (src/aboutBook.ts), the
 * owner's pick of the ones tried on 21 Nov 2026: the shadow a turning page
 * casts, the corner that lifts to show a page can be pulled, the page that
 * bends as it turns, and snapshots that develop like instant photos. Until
 * the visitor first turns a page, the corner also lifts by itself every few
 * seconds and a handwritten note under it says the pages turn (owner, 22 Nov). The arithmetic is in src/lib/pageEffects.ts.
 * With reduced motion the corner stays down and the snapshots are simply
 * there; the book itself changes pages at once.
 */
export function pageTurnEffects(): BookEffects[] {
    // The bend copies the turning page, so it runs last, once the others have done their work on it.
    return [castShadow(), cornerPeel(), turnNote(), photoDevelop(), paperBend()];
}

const layer = (className: string): HTMLElement => {
    const element = document.createElement('div');

    element.className = className;
    element.setAttribute('aria-hidden', 'true');

    return element;
};

/** Whether the visitor has turned a page since the book opened on the given spread. */
const hasTurned = (view: BookView, openedOn: number | null): boolean => Boolean(view.turn) || (openedOn !== null && view.spread !== openedOn);

/** Runs a callback once, the first time the book is half in view. */
const whenBookSeen = (book: HTMLElement, callback: () => void) => {
    const watcher = new IntersectionObserver(
        (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                watcher.disconnect();
                callback();
            }
        },
        { threshold: 0.5 },
    );

    watcher.observe(book);
};

/**
 * A turning page casts a shadow on the pages under it, deepest while it stands
 * upright, and a soft sheen slides across it (drawn by the faces' ::after in
 * src/styles/home.css, from --sheen-front and --sheen-back).
 */
function castShadow(): BookEffects {
    let left: HTMLElement | null = null;
    let right: HTMLElement | null = null;

    const cast = (element: HTMLElement, strength: number, from: number, reach: number, zIndex: number) => {
        element.style.opacity = strength > 0.005 ? '1' : '0';
        element.style.zIndex = String(zIndex);
        element.style.setProperty('--cast-alpha', strength.toFixed(3));
        element.style.setProperty('--cast-from', `${(from * 100).toFixed(2)}%`);
        element.style.setProperty('--cast-to', `${((from + reach) * 100).toFixed(2)}%`);
    };

    return {
        built: ({ stage }) => {
            left = layer('book__cast book__cast--left');
            right = layer('book__cast book__cast--right');
            stage.append(left, right);
        },
        rendered: ({ turn, turnedShare, zIndexes, leaves, plan }) => {
            if (!left || !right) {
                return;
            }

            leaves.forEach((leaf) => {
                leaf.style.removeProperty('--sheen-front');
                leaf.style.removeProperty('--sheen-back');
            });

            if (!turn) {
                left.style.opacity = '0';
                right.style.opacity = '0';

                return;
            }

            const share = turnedShare(turn.leaf);
            const shadows = castShadows(share);
            const sheen = sheenPositions(share);
            // Just under the turning page.
            const zIndex = zIndexes[turn.leaf] - 1;

            cast(right, shadows.right.strength, shadows.right.from, shadows.right.reach, zIndex);

            // On a phone nothing lies on the left: a turned page goes off the side.
            if (plan.pagesPerSpread === 2) {
                cast(left, shadows.left.strength, shadows.left.from, shadows.left.reach, zIndex);
            } else {
                left.style.opacity = '0';
            }

            leaves[turn.leaf].style.setProperty('--sheen-front', `${(sheen.front * 100).toFixed(2)}%`);
            leaves[turn.leaf].style.setProperty('--sheen-back', `${(sheen.back * 100).toFixed(2)}%`);
        },
    };
}

/** Seconds between the corner's hints, at random within this range, until the first turn. */
const HINT_EVERY = [3.5, 6.5] as const;

/**
 * The outer bottom corner of a page that can turn curls up as the pointer
 * comes near, more the nearer it gets, to show the page can be pulled. Until
 * the visitor first turns a page, the right corner also lifts by itself when
 * the book is first seen and then every few seconds while it is in view and
 * the pointer is elsewhere, which is the only hint on a touch screen.
 */
function cornerPeel(): BookEffects {
    /** How far each corner is lifted, in page widths. */
    const lift = { left: 0, right: 0 };
    let current: BookView | null = null;
    let listening = false;
    let hovering = false;
    let inView = false;
    let turned = false;
    let openedOn: number | null = null;
    let hintTween: gsap.core.Tween | null = null;
    let hintTimer = 0;

    const apply = () => {
        if (!current) {
            return;
        }

        const { leaves, spread, plan, turn, pageWidth, stage } = current;
        const right = !turn && spread < leaves.length ? leaves[spread].querySelector<HTMLElement>('.book__face--front') : null;
        const left = !turn && spread > 0 && plan.pagesPerSpread === 2 ? leaves[spread - 1].querySelector<HTMLElement>('.book__face--back') : null;

        stage.querySelectorAll<HTMLElement>('.is-peeled').forEach((face) => {
            if (face !== right && face !== left) {
                face.classList.remove('is-peeled');
            }
        });

        const peel = (face: HTMLElement | null, share: number) => {
            if (!face) {
                return;
            }

            if (!face.querySelector(':scope > .book__flap')) {
                face.append(layer('book__flap'));
            }

            face.style.setProperty('--peel', `${(share * pageWidth).toFixed(2)}px`);
            face.classList.toggle('is-peeled', share * pageWidth > 0.5);
        };

        peel(right, lift.right);
        peel(left, lift.left);
    };

    const toRight = gsap.quickTo(lift, 'right', { duration: 0.35, ease: 'power3.out', onUpdate: apply });
    const toLeft = gsap.quickTo(lift, 'left', { duration: 0.35, ease: 'power3.out', onUpdate: apply });

    /** The right corner lifts a little and drops back, as if the page wants turning. */
    const hint = (delay = 0) => {
        if (current && !current.reducedMotion) {
            hintTween = gsap.to(lift, { right: 0.13, duration: 0.55, delay, ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 0.35, onUpdate: apply });
        }
    };

    /** Hints again after a while, at random, for as long as the book is in view, untouched and not yet turned. */
    const hintLater = () => {
        window.clearTimeout(hintTimer);

        if (turned) {
            return;
        }

        const [shortest, longest] = HINT_EVERY;

        hintTimer = window.setTimeout(
            () => {
                if (inView && !hovering && !turned && current && !current.turn && document.visibilityState === 'visible') {
                    hint();
                }

                hintLater();
            },
            (shortest + Math.random() * (longest - shortest)) * 1000,
        );
    };

    const listen = (book: HTMLElement) => {
        if (listening) {
            return;
        }

        listening = true;

        book.addEventListener('pointermove', (event) => {
            if (!current || event.pointerType === 'touch' || current.turn || current.reducedMotion) {
                return;
            }

            // The pointer takes over from a hint.
            hovering = true;
            hintTween?.kill();
            hintTween = null;

            const bounds = book.getBoundingClientRect();
            const width = current.pageWidth;
            const spine = bounds.left + (current.plan.pagesPerSpread === 2 ? width : 0);
            const fromRight = Math.hypot(event.clientX - (spine + width), event.clientY - bounds.bottom) / width;
            const fromLeft = Math.hypot(event.clientX - (spine - width), event.clientY - bounds.bottom) / width;

            toRight(peelLift(fromRight));
            toLeft(current.plan.pagesPerSpread === 2 ? peelLift(fromLeft) : 0);
        });

        book.addEventListener('pointerleave', () => {
            hovering = false;
            toRight(0);
            toLeft(0);
        });

        new IntersectionObserver(
            ([entry]) => {
                inView = entry.isIntersecting;
            },
            { threshold: 0.5 },
        ).observe(book);

        whenBookSeen(book, () => {
            hint(0.6);
            hintLater();
        });
    };

    return {
        built: (view) => {
            current = view;

            if (!turned) {
                openedOn = view.spread;
            }

            listen(view.book);
        },
        rendered: (view) => {
            const turnStarted = view.turn && !current?.turn;

            current = view;

            if (!turned && hasTurned(view, openedOn)) {
                turned = true;
                window.clearTimeout(hintTimer);
            }

            // A page that starts to turn lies flat first.
            if (turnStarted) {
                gsap.killTweensOf(lift);
                lift.left = 0;
                lift.right = 0;
            }

            apply();
        },
    };
}

/** A handwritten note under the page's lower corner, saying the pages turn, until the visitor first turns one. */
function turnNote(): BookEffects {
    let note: HTMLElement | null = null;
    let openedOn: number | null = null;

    return {
        built: (view) => {
            if (!note) {
                note = layer('book__note');
                note.innerHTML =
                    '<span>turn the page</span>' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c7-1 12-6 13-17"/><path d="M11.5 7.5 16 3l3.5 5.5"/></svg>';
                view.book.append(note);
                whenBookSeen(view.book, () => view.book.classList.add('is-noted'));
            }

            if (!view.book.classList.contains('is-turned')) {
                openedOn = view.spread;
            }
        },
        rendered: (view) => {
            if (hasTurned(view, openedOn)) {
                view.book.classList.add('is-turned');
            }
        },
    };
}

/** Seconds for a snapshot to develop. */
const DEVELOP_SECONDS = 2.6;

/**
 * Each snapshot develops like an instant photo the first time its page comes
 * into view: pale and flat, then the shapes, then the colour. A page a turn
 * uncovers starts at once; the page on the turning leaf stays blank until it
 * lands. Only photos develop: the placeholders are left as they are.
 */
function photoDevelop(): BookEffects {
    const developed = new Set<HTMLElement>();
    let seen = false;
    let watching = false;
    let latest: BookView | null = null;

    const pictureOf = (page: HTMLElement) => page.querySelector<HTMLElement>('.book-page__photo img');

    const blank = (page: HTMLElement, reducedMotion: boolean) => {
        if (!developed.has(page) && !reducedMotion) {
            pictureOf(page)?.style.setProperty('filter', developFilter(0));
        }
    };

    const develop = (page: HTMLElement, reducedMotion: boolean) => {
        const picture = pictureOf(page);

        if (developed.has(page) || !picture) {
            return;
        }

        developed.add(page);

        if (reducedMotion) {
            picture.style.removeProperty('filter');

            return;
        }

        const state = { progress: 0 };

        picture.style.filter = developFilter(0);
        gsap.to(state, {
            progress: 1,
            duration: DEVELOP_SECONDS,
            ease: 'power1.inOut',
            onUpdate: () => {
                picture.style.filter = developFilter(state.progress);
            },
            onComplete: () => {
                picture.style.removeProperty('filter');
            },
        });
    };

    const update = (view: BookView) => {
        const { turn, plan, pages, reducedMotion } = view;

        if (!turn) {
            pagesInSpread(plan, view.spread).forEach((index) => develop(pages[index], reducedMotion));

            return;
        }

        const leaf = plan.leaves[turn.leaf];

        pagesInSpread(plan, view.spread + turn.direction).forEach((index) => {
            if (index === leaf.front || index === leaf.back) {
                blank(pages[index], reducedMotion);
            } else {
                develop(pages[index], reducedMotion);
            }
        });
    };

    return {
        built: (view) => {
            latest = view;

            if (watching) {
                return;
            }

            watching = true;
            // Until the book is seen, its first snapshots wait undeveloped.
            pagesInSpread(view.plan, view.spread).forEach((index) => blank(view.pages[index], view.reducedMotion));
            whenBookSeen(view.book, () => {
                seen = true;

                if (latest) {
                    update(latest);
                }
            });
        },
        rendered: (view) => {
            latest = view;

            if (seen) {
                update(view);
            }
        },
    };
}

/** Upright strips a bending page is cut into. */
const BEND_STRIPS = 10;

/**
 * A turning page bends instead of swinging like a board (see bendAngles).
 * While it turns, the leaf is swapped for a copy cut into upright strips,
 * each hanging from the one before and turned a little further, and each lit
 * by how much it faces the light. The real leaf is back as soon as the page
 * lands.
 */
function paperBend(): BookEffects {
    let curl: HTMLElement | null = null;
    let curlLeaf = -1;
    let strips: HTMLElement[] = [];

    /** A copy of a page on a sheet as wide as the page, so its padding (in %) comes out as on the page itself, slid along to the strip's slice. */
    const copy = (page: Element, offset: number): HTMLElement => {
        const sheet = document.createElement('div');
        const clone = page.cloneNode(true) as HTMLElement;

        clone.removeAttribute('id');
        clone.inert = true;
        sheet.className = 'book__strip-sheet';
        sheet.style.setProperty('--strip-offset', String(offset));
        sheet.append(clone);

        return sheet;
    };

    const drop = () => {
        curl?.remove();
        curl = null;
        curlLeaf = -1;
        strips = [];
    };

    const make = (view: BookView, leafIndex: number) => {
        drop();

        const leaf = view.leaves[leafIndex];
        const front = leaf.querySelector('.book__face--front > .book-page');
        const back = leaf.querySelector('.book__face--back > .book-page');

        if (!front || !back) {
            return;
        }

        curl = layer('book__curl');
        curl.style.setProperty('--strips', String(BEND_STRIPS));

        let parent: HTMLElement = curl;

        for (let index = 0; index < BEND_STRIPS; index++) {
            const strip = document.createElement('div');
            const frontFace = document.createElement('div');
            const backFace = document.createElement('div');

            strip.className = ['book__strip', index === 0 ? 'book__strip--first' : '', index === BEND_STRIPS - 1 ? 'book__strip--last' : ''].join(' ').trim();
            frontFace.className = 'book__strip-face book__strip-face--front';
            backFace.className = 'book__strip-face book__strip-face--back';
            frontFace.append(copy(front, index));
            backFace.append(copy(back, BEND_STRIPS - 1 - index));
            strip.append(frontFace, backFace);
            parent.append(strip);
            strips.push(strip);
            parent = strip;
        }

        view.stage.append(curl);
        curlLeaf = leafIndex;
    };

    return {
        built: drop,
        rendered: (view) => {
            const { turn } = view;

            if (!turn) {
                drop();

                return;
            }

            if (curlLeaf !== turn.leaf) {
                make(view, turn.leaf);
            }

            if (!curl) {
                return;
            }

            const angles = bendAngles(view.turnedShare(turn.leaf), turn.direction, BEND_STRIPS);
            // The light at each joint between strips, so each strip can blend from one to the next.
            const joints = [angles[0], ...angles.slice(1).map((angle, index) => (angle + angles[index]) / 2), angles[angles.length - 1]];

            curl.style.zIndex = String(view.zIndexes[turn.leaf]);
            view.leaves[turn.leaf].style.visibility = 'hidden';

            strips.forEach((strip, index) => {
                const turnBy = index === 0 ? angles[0] : angles[index] - angles[index - 1];
                const [from, to] = [paperShading(joints[index]), paperShading(joints[index + 1])];

                strip.style.transform = `rotateY(${(-turnBy).toFixed(3)}deg)`;
                strip.style.setProperty('--dark-a', from.dark.toFixed(3));
                strip.style.setProperty('--dark-b', to.dark.toFixed(3));
                strip.style.setProperty('--light-a', from.light.toFixed(3));
                strip.style.setProperty('--light-b', to.light.toFixed(3));
            });
        },
    };
}
