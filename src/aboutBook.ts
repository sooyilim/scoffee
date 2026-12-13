import { gsap } from 'gsap';
import { type BookPlan, dragProgress, fanPose, finishesTurn, leafPlace, leafStacking, pagesInSpread, planBook, spreadCount, spreadLabel, spreadShowing, type TurnState } from './lib/flipBook';

/**
 * The About section's open book (#about in resources/views/home.blade.php).
 * The pages are plain articles that read in order without JavaScript. This
 * binds them onto leaves that turn over the spine. On a wide screen the book
 * lies open on its first two pages, with the pages read and still to come
 * fanned out either side; on a phone it shows one page at a time. A page turns when it is dragged or flicked,
 * when either side is tapped, with a sideways trackpad swipe, or with the
 * arrow keys. Under the book is a dot for each spread: the open one is drawn
 * long, and a dot pressed turns the pages one after another until its spread
 * is open. Effects layered over the turns (src/aboutBookEffects.ts) hook in
 * through BookEffects. With reduced motion the page changes at once instead
 * of turning.
 */

/** Phones and tablets held upright read one page at a time. Keep in step with the media query in src/styles/home.css. */
const SINGLE_PAGE = '(max-width: 820px)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Seconds for a whole turn. A page let go mid-turn finishes in its share of this. */
const TURN_SECONDS = 0.9;

/** Seconds for each turn on the way to a spread whose dot was pressed. */
const JUMP_TURN_SECONDS = 0.45;

/** Pointer travel, in pixels, before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD = 6;

/** A pointer held still this long, in milliseconds, before letting go has no flick left in it. */
const FLICK_WINDOW = 100;

/** How much darker each page further down a fan is drawn, as the opacity of a shade over it. */
const FAN_SHADE = 0.07;

/** Sideways trackpad travel, in pixels, that turns one page. */
const SWIPE_DISTANCE = 40;

/** Quiet time, in milliseconds, that ends a trackpad swipe, so its momentum turns only one page. */
const SWIPE_SETTLE = 220;

interface Press {
    pointerId: number;
    startX: number;
    startY: number;
    lastTime: number;
    speed: number;
    dragging: boolean;
}

/** The book as it stands, handed to page-turn effects each time it is drawn. */
export interface BookView {
    book: HTMLElement;
    stage: HTMLElement;
    leaves: HTMLElement[];
    pages: HTMLElement[];
    plan: BookPlan;
    spread: number;
    turn: TurnState | null;
    pageWidth: number;
    reducedMotion: boolean;
    /** How far over a leaf lies, from 0 flat on the right to 1 flat on the left. */
    turnedShare: (leaf: number) => number;
    /** Each leaf's z-index. They are even, so a layer can sit between two leaves on an odd one. */
    zIndexes: number[];
}

/** An effect layered over the book. Both hooks are optional. */
export interface BookEffects {
    /** After the leaves are laid out afresh: on start, and when the screen changes shape. */
    built?: (view: BookView) => void;
    /** After every draw. */
    rendered?: (view: BookView) => void;
}

/** The book once it is set up, for its arrival (src/aboutBookArrival.ts). */
export interface AboutBook {
    book: HTMLElement;
    controls: HTMLElement;
    /** How far the fans either side are spread, from 0 (every page squared up under the open spread) to 1. */
    spreadFans: (share: number) => void;
}

/** Sets up the book, with effects run in the order given, after each build and each draw. Returns null when the page has no book. */
export function setUpAboutBook(effects: BookEffects[] = []): AboutBook | null {
    const section = document.querySelector<HTMLElement>('[data-about]');
    const book = section?.querySelector<HTMLElement>('[data-book]');
    const controls = section?.querySelector<HTMLElement>('[data-book-controls]');
    const counter = controls?.querySelector<HTMLElement>('[data-book-counter]');
    const dotList = controls?.querySelector<HTMLElement>('[data-book-dots]');

    if (!section || !book || !controls || !counter || !dotList) {
        return null;
    }

    const pages = Array.from(book.querySelectorAll<HTMLElement>('[data-book-page]'));
    const labels = pages.map((page) => page.dataset.pageLabel ?? '');
    const numberedPages = labels.filter((label) => /^\d+$/.test(label)).length;
    const singlePage = window.matchMedia(SINGLE_PAGE);
    const reducedMotion = window.matchMedia(REDUCED_MOTION);

    let plan: BookPlan = planBook(pages.length, 2);
    let stage: HTMLElement | null = null;
    let base: HTMLElement | null = null;
    let opening: HTMLElement | null = null;
    let leaves: HTMLElement[] = [];
    let spread = 0;
    let turn: TurnState | null = null;
    /** Where a turn that is animating will land: over (true) or back (false). Null while a finger holds it. */
    let landing: boolean | null = null;
    let tween: gsap.core.Tween | null = null;
    let press: Press | null = null;
    let dots: HTMLButtonElement[] = [];
    /** The spread whose dot was pressed, while the pages turn towards it. */
    let goal: number | null = null;
    /** How far the fans are spread, while the book arrives. */
    let fanSpread = 1;

    /** How far over a leaf lies, from 0 flat on the right to 1 flat on the left. */
    const turnedShare = (leaf: number): number => {
        if (turn?.leaf === leaf) {
            return turn.direction === 1 ? turn.progress : 1 - turn.progress;
        }

        return leaf < spread ? 1 : 0;
    };

    const render = () => {
        if (!stage || !base) {
            return;
        }

        const zIndexes = leafStacking(leaves.length, spread, turn?.leaf ?? null).map((order) => order * 2);
        // A phone has no room for fans: its pages lie square.
        const fanAmount = (plan.pagesPerSpread === 2 ? 1 : 0) * fanSpread;
        const width = pageWidth();

        /** Places a leaf (or the base) in its fan, then turns it about the spine. */
        const pose = (element: HTMLElement, index: number, turned: number) => {
            const place = leafPlace(index, spread, turn);
            const { shift, scale } = fanPose(place.depth, width, fanAmount);
            const outwards = place.side === 'left' ? -1 : 1;

            element.style.transform = `translateX(${(outwards * shift).toFixed(2)}px) scale(${scale.toFixed(4)}) rotateY(${-180 * turned}deg)`;
            element.style.setProperty('--shade', (Math.min(4, place.depth) * FAN_SHADE * fanAmount).toFixed(3));
        };

        pose(base, leaves.length, 0);

        if (opening) {
            pose(opening, -1, 0);
        }

        leaves.forEach((leaf, index) => {
            const turned = turnedShare(index);

            pose(leaf, index, turned);
            leaf.style.zIndex = String(zIndexes[index]);
            leaf.style.setProperty('--fold', Math.sin(turned * Math.PI).toFixed(3));
            // On a phone a turned page lies off the side of the screen; it is hidden once it lands.
            leaf.style.visibility = plan.pagesPerSpread === 1 && turned === 1 && turn?.leaf !== index ? 'hidden' : '';
        });

        stage.style.setProperty('--stack-right', String(leaves.length - spread));

        const inView = pagesInSpread(plan, spread);

        pages.forEach((page, index) => {
            page.inert = !inView.includes(index);
        });

        counter.textContent = spreadLabel(
            inView.map((page) => labels[page]),
            numberedPages,
        );

        // The dot moves on once a turning page is past halfway.
        const shown = turn && turn.progress >= 0.5 ? spread + turn.direction : spread;

        dots.forEach((dot, index) => {
            if (index === shown) {
                dot.setAttribute('aria-current', 'true');
            } else {
                dot.removeAttribute('aria-current');
            }
        });

        const current = view(zIndexes);

        effects.forEach((effect) => effect.rendered?.(current));
    };

    /** The book as it stands, for page-turn effects. Only called once the book is built. */
    const view = (zIndexes = leafStacking(leaves.length, spread, turn?.leaf ?? null).map((order) => order * 2)): BookView => ({
        book,
        stage: stage as HTMLElement,
        leaves,
        pages,
        plan,
        spread,
        turn,
        pageWidth: pageWidth(),
        reducedMotion: reducedMotion.matches,
        turnedShare,
        zIndexes,
    });

    const face = (page: HTMLElement, className: string): HTMLElement => {
        const wrapper = document.createElement('div');

        wrapper.className = className;
        wrapper.append(page);

        return wrapper;
    };

    const blankPage = (): HTMLElement => {
        const page = document.createElement('div');

        page.className = 'book-page book-page--blank';
        page.setAttribute('aria-hidden', 'true');

        return page;
    };

    /** Lays the pages onto leaves for the current screen, opening on the spread that shows a given page. */
    const build = (openOnPage: number) => {
        plan = planBook(pages.length, singlePage.matches ? 1 : 2);

        const nextStage = document.createElement('div');

        nextStage.className = 'book__stage';
        const basePage = plan.base === null ? blankPage() : pages[plan.base];

        base = face(basePage, 'book__base');
        nextStage.append(base);
        basePage.classList.add('is-recto');
        basePage.classList.remove('is-verso');
        opening = null;

        if (plan.opening !== null) {
            opening = face(pages[plan.opening], 'book__base book__base--opening');
            nextStage.append(opening);
            pages[plan.opening].classList.add('is-verso');
            pages[plan.opening].classList.remove('is-recto');
        }

        leaves = plan.leaves.map((leaf) => {
            const element = document.createElement('div');
            const back = leaf.back === null ? blankPage() : pages[leaf.back];

            element.className = 'book__leaf';
            element.append(face(pages[leaf.front], 'book__face book__face--front'), face(back, 'book__face book__face--back'));
            pages[leaf.front].classList.add('is-recto');
            pages[leaf.front].classList.remove('is-verso');
            back.classList.add('is-verso');
            back.classList.remove('is-recto');

            return element;
        });

        nextStage.append(...leaves);
        stage?.remove();
        book.append(nextStage);
        stage = nextStage;
        book.classList.toggle('is-single', plan.pagesPerSpread === 1);
        spread = spreadShowing(plan, openOnPage);
        dots = Array.from({ length: spreadCount(plan) }, (_, index) => {
            const dot = document.createElement('button');

            dot.type = 'button';
            dot.className = 'book-controls__dot';
            dot.setAttribute(
                'aria-label',
                spreadLabel(
                    pagesInSpread(plan, index).map((page) => labels[page]),
                    numberedPages,
                ),
            );
            dot.addEventListener('click', () => jumpTo(index));

            return dot;
        });
        dotList.replaceChildren(...dots);

        const built = view();

        effects.forEach((effect) => effect.built?.(built));
        render();
    };

    const canTurn = (direction: 1 | -1): boolean => (direction === 1 ? spread < spreadCount(plan) - 1 : spread > 0);

    const land = () => {
        if (turn && landing) {
            spread += turn.direction;
        }

        tween?.kill();
        tween = null;
        turn = null;
        landing = null;
        render();
    };

    /** Animates the turn in hand to its end: over, or back where it started. A turn on the way to a pressed dot is quicker. */
    const settle = (goesOver: boolean, ease: string, onTheWay = false) => {
        if (!turn) {
            return;
        }

        const target = goesOver ? 1 : 0;
        const duration = reducedMotion.matches ? 0 : Math.max(0.15, (onTheWay ? JUMP_TURN_SECONDS : TURN_SECONDS) * Math.abs(target - turn.progress));

        landing = goesOver;
        tween = gsap.to(turn, {
            progress: target,
            duration,
            ease,
            onUpdate: render,
            onComplete: () => {
                land();
                turnTowardsGoal();
            },
        });
    };

    /** Turns one page. Any other way of turning gives up on a pressed dot's spread. */
    const turnPage = (direction: 1 | -1, onTheWay = false) => {
        if (!onTheWay) {
            goal = null;
        }

        // A turn still animating lands at once, so quick presses each turn a page.
        if (turn && landing !== null) {
            land();
        }

        if (turn || !canTurn(direction)) {
            return;
        }

        turn = { leaf: direction === 1 ? spread : spread - 1, direction, progress: 0 };
        settle(true, onTheWay ? 'power1.inOut' : 'power2.inOut', onTheWay);
    };

    const turnTowardsGoal = () => {
        if (goal === null || goal === spread) {
            goal = null;

            return;
        }

        turnPage(goal > spread ? 1 : -1, true);
    };

    /** Turns the pages, one after another, until a spread is open. A turn already under way finishes first. */
    const jumpTo = (target: number) => {
        goal = target;

        if (!turn) {
            turnTowardsGoal();
        }
    };

    const pageWidth = (): number => book.offsetWidth / plan.pagesPerSpread;

    /** A tap on the right of the book turns forwards, on the left backwards. */
    const tap = (clientX: number) => {
        const bounds = book.getBoundingClientRect();
        const split = bounds.left + bounds.width * (plan.pagesPerSpread === 2 ? 0.5 : 0.35);

        turnPage(clientX >= split ? 1 : -1);
    };

    book.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || (event.target instanceof Element && event.target.closest('a, button'))) {
            return;
        }

        goal = null;

        if (turn && landing !== null) {
            land();
        }

        press = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, lastTime: event.timeStamp, speed: 0, dragging: false };
    });

    book.addEventListener('pointermove', (event) => {
        if (!press || event.pointerId !== press.pointerId) {
            return;
        }

        const dragX = event.clientX - press.startX;

        if (!press.dragging) {
            if (Math.abs(dragX) < DRAG_THRESHOLD) {
                return;
            }

            const direction = dragX < 0 ? 1 : -1;

            // Mostly up or down is the page scrolling, and a drag past either end of the book has nothing to turn.
            if (Math.abs(event.clientY - press.startY) > Math.abs(dragX) || turn || !canTurn(direction)) {
                press = null;

                return;
            }

            press.dragging = true;
            book.setPointerCapture(event.pointerId);
            book.classList.add('is-dragging');
            turn = { leaf: direction === 1 ? spread : spread - 1, direction, progress: 0 };
        }

        if (!turn) {
            return;
        }

        const progress = dragProgress(dragX, pageWidth(), turn.direction);
        const seconds = (event.timeStamp - press.lastTime) / 1000;

        if (seconds > 0) {
            press.speed = (progress - turn.progress) / seconds;
        }

        press.lastTime = event.timeStamp;
        turn.progress = progress;
        render();
    });

    const release = (event: PointerEvent) => {
        if (!press || event.pointerId !== press.pointerId) {
            return;
        }

        const { dragging, lastTime } = press;
        const speed = event.timeStamp - lastTime > FLICK_WINDOW ? 0 : press.speed;

        press = null;
        book.classList.remove('is-dragging');

        if (dragging && turn) {
            settle(event.type === 'pointerup' && finishesTurn(turn.progress, speed), 'power2.out');
        } else if (event.type === 'pointerup') {
            tap(event.clientX);
        }
    };

    book.addEventListener('pointerup', release);
    book.addEventListener('pointercancel', release);

    let swipeDistance = 0;
    let swipeSpent = false;
    let swipeTimer = 0;

    book.addEventListener(
        'wheel',
        (event) => {
            if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) {
                return;
            }

            // Sideways only: the browser would otherwise take it as back or forward through history.
            event.preventDefault();
            window.clearTimeout(swipeTimer);
            swipeTimer = window.setTimeout(() => {
                swipeDistance = 0;
                swipeSpent = false;
            }, SWIPE_SETTLE);

            if (swipeSpent) {
                return;
            }

            swipeDistance += event.deltaX;

            if (Math.abs(swipeDistance) >= SWIPE_DISTANCE) {
                swipeSpent = true;
                turnPage(swipeDistance > 0 ? 1 : -1);
            }
        },
        { passive: false },
    );

    book.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            turnPage(event.key === 'ArrowRight' ? 1 : -1);
        }
    });

    singlePage.addEventListener('change', () => {
        // A page held mid-drag falls back, and letting go afterwards is not taken as a tap.
        press = null;
        goal = null;
        book.classList.remove('is-dragging');

        if (turn) {
            landing = landing ?? false;
            land();
        }

        build(pagesInSpread(plan, spread)[0]);
    });

    book.tabIndex = 0;
    book.setAttribute('role', 'group');
    book.setAttribute('aria-roledescription', 'book');
    book.setAttribute('aria-labelledby', section.getAttribute('aria-labelledby') ?? '');
    section.classList.add('is-book');
    controls.hidden = false;
    build(0);
    book.querySelector('[data-book-pages]')?.remove();

    return {
        book,
        controls,
        spreadFans: (share) => {
            fanSpread = share;
            render();
        },
    };
}
