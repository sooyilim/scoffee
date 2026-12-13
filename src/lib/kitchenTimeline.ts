/**
 * The scroll timelines of the home page's kitchen (#story and #oven in
 * resources/views/home.blade.php): which stretch of the scroll shows which part
 * of the films, where the film sits on screen, and how the oven zooms out as it arrives
 * and bakes. There is no DOM here; src/kitchenStory.ts plays the films.
 */

/** The making films' frame, in pixels. Every edge fades to the page colour, so the film can be cropped or overhang freely. */
export const FILM = { width: 1280, height: 720 } as const;

/**
 * How much scrolling each stretch of the kitchen takes, in hundredths of a
 * screen height (vh). The scroll starts while the kitchen is still sliding up
 * over the book (see MAKING_START_VH), so the pour is under way before it
 * fills the screen.
 */
export const MAKING_SEGMENTS = [
    // The first frame of the pour, with its words, as the kitchen starts to come up.
    ['holdStart', 20],
    // The pour, from its first frame to its last. It is 4.3 s, so about a third of a screen per second of film.
    ['pour', 145],
    // The bowl glides left and grows to where the mixing shot starts. The mixer starts down, and the mixing words come in, before it is there.
    ['slide', 50],
    // The rest of the mixer's way down from above.
    ['mixerIn', 35],
    // The mixing, from its first frame to its last (6 s), at the pour's pace.
    ['mix', 200],
    // The mixer keeps turning on its own until the page scrolls on.
    ['loopHold', 70],
] as const;

export type MakingStretch = (typeof MAKING_SEGMENTS)[number][0];

export const MAKING_LENGTH_VH = MAKING_SEGMENTS.reduce((sum, [, vh]) => sum + vh, 0);

/** The kitchen starts playing once its top has slid up to here over the book, in vh from the top of the screen. */
export const MAKING_START_VH = 90;

/** How tall the kitchen section is, in vh: its stage stays stuck to the screen until the last stretch has played. */
export const MAKING_SECTION_VH = 100 - MAKING_START_VH + MAKING_LENGTH_VH;

/**
 * How far through the kitchen the page has scrolled, from 0 to 1, given where
 * the section's top is on screen (in pixels, negative once above it): 0 until
 * the top has risen to MAKING_START_VH, then on through MAKING_LENGTH_VH of
 * scrolling.
 */
export function makingProgress(top: number, screenHeight: number): number {
    if (screenHeight <= 0) {
        return 0;
    }

    return clamp(((MAKING_START_VH / 100) * screenHeight - top) / ((MAKING_LENGTH_VH / 100) * screenHeight));
}

/** Where each stretch starts and ends, as shares of the whole scroll through the kitchen. */
export const MAKING_STRETCHES = (() => {
    const stretches = {} as Record<MakingStretch, [number, number]>;
    let at = 0;

    for (const [name, vh] of MAKING_SEGMENTS) {
        stretches[name] = [at / MAKING_LENGTH_VH, (at + vh) / MAKING_LENGTH_VH];
        at += vh;
    }

    return stretches;
})();

/** Where the bowl sits in the mixing shot, as a transform of the pour's frame (film pixels from its top-left corner). */
export const BOWL_SLIDE = { scale: 1.25, x: -870, y: -127.5 } as const;

/**
 * How far through the bowl's glide the mixer starts coming down, and the
 * mixing words come in: by then the bowl is clear of the right of the screen,
 * where the words stand (owner, 22 Nov: no empty bowl between the two).
 */
export const MIXER_FROM_SLIDE = 0.4;
export const MIX_COPY_FROM_SLIDE = 0.55;

/** The middle of the bowl in the pour, in film pixels. */
export const BOWL_CENTRE = { x: 992, y: 502 } as const;

/** On a wide screen the film is this share of the most that fits, so the kitchen sits smaller and more to the middle (owner, 23 Nov). Its edges fade to the paper, so the room around it doesn't show. */
export const WIDE_FILM_SHARE = 0.75;

/** On a close-up (a phone), this much of the film's width fills the screen. */
const CLOSE_UP_FILM_WIDTH = 680;

/** On a close-up, the bowl sits this far down the screen, leaving room for the words beneath. */
const CLOSE_UP_BOWL_HEIGHT = 0.4;

export interface MakingFrame {
    /** How far through the pour to show, or null once the mixing has taken over. */
    pour: number | null;
    /** How far the bowl has glided from the pour to the mixing position, eased. */
    slide: number;
    /** How far down the mixer has come, or null while it is out of sight. */
    mixer: number | null;
    /** How far through the mixing to show, or null outside it. */
    mix: number | null;
    /** Whether the mixer is turning on its own, at the end. */
    looping: boolean;
    /** The words on screen, if any. */
    copy: 'pour' | 'mix' | null;
    /** Whether the "scroll to explore" hint still shows. */
    hint: boolean;
}

export interface FilmPlacement {
    scale: number;
    x: number;
    y: number;
}

export interface OvenFrame {
    /** How far the oven is zoomed in, from 1 (as it first appears) to 0 (once it holds). */
    zoom: number;
    /** The oven light, as a brightness: dim until it comes on as the oven arrives. */
    lamp: number;
    /** How far the bake has gone, from cut dough (0) to golden (1). */
    bake: number;
}

const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));

const within = (progress: number, [start, end]: readonly [number, number]): number => clamp((progress - start) / (end - start));

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** What the kitchen shows at a point in its scroll, from 0 (the pour's first frame) to 1 (the mixer turning on its own). */
export function makingFrame(progress: number): MakingFrame {
    const p = clamp(progress);
    const stretches = MAKING_STRETCHES;
    const pouring = p < stretches.mix[0];
    const finished = p >= stretches.mix[1];
    const mixerStart = lerp(stretches.slide[0], stretches.slide[1], MIXER_FROM_SLIDE);
    const mixCopyStart = lerp(stretches.slide[0], stretches.slide[1], MIX_COPY_FROM_SLIDE);

    let copy: MakingFrame['copy'] = null;

    if (p < stretches.slide[0]) {
        copy = 'pour';
    } else if (p >= mixCopyStart) {
        copy = 'mix';
    }

    return {
        pour: pouring ? within(p, stretches.pour) : null,
        slide: pouring ? easeInOut(within(p, stretches.slide)) : 1,
        mixer: pouring && p > mixerStart ? within(p, [mixerStart, stretches.mixerIn[1]]) : null,
        mix: !pouring && !finished ? within(p, stretches.mix) : null,
        looping: finished,
        copy,
        hint: p <= stretches.holdStart[1] * 0.2,
    };
}

/**
 * Where the mixing shot's frame lies over the pour's while the bowl glides
 * (0 where the pour leaves it, 1 where the mixing shot has it), so anything
 * drawn in the mixing shot, the mixer, stays over the bowl. As a transform of
 * film pixels from the frame's top-left corner: scale, then move.
 */
export function mixingShotPose(slide: number): FilmPlacement {
    const scale = (1 + (BOWL_SLIDE.scale - 1) * slide) / BOWL_SLIDE.scale;

    return { scale, x: BOWL_SLIDE.x * (slide - scale), y: BOWL_SLIDE.y * (slide - scale) };
}

/**
 * Where the film sits on screen. A wide screen shows the whole frame, smaller
 * than the screen and centred. A close-up fills a phone with the bowl and
 * follows it as it glides across.
 */
export function placeFilm(screen: { width: number; height: number }, slide: number, closeUp: boolean): FilmPlacement {
    if (!closeUp) {
        const scale = Math.min(screen.width / FILM.width, screen.height / FILM.height) * WIDE_FILM_SHARE;

        return { scale, x: (screen.width - FILM.width * scale) / 2, y: (screen.height - FILM.height * scale) / 2 };
    }

    const scale = screen.width / CLOSE_UP_FILM_WIDTH;
    const bowlX = lerp(BOWL_CENTRE.x, BOWL_CENTRE.x * BOWL_SLIDE.scale + BOWL_SLIDE.x, slide);
    const bowlY = lerp(BOWL_CENTRE.y, BOWL_CENTRE.y * BOWL_SLIDE.scale + BOWL_SLIDE.y, slide);

    return { scale, x: screen.width / 2 - bowlX * scale, y: screen.height * CLOSE_UP_BOWL_HEIGHT - bowlY * scale };
}

/**
 * The oven at a point in the scroll. Arrival runs from 0, as the section's top
 * comes up from the foot of the screen, to 1 as it reaches the top and holds;
 * the oven zooms out to its size over most of that, and its light comes on.
 * Progress then runs from 0 to 1 while it holds, and bakes the scones.
 */
export function ovenFrame(arrival: number, progress: number): OvenFrame {
    return {
        zoom: 1 - easeInOut(clamp((arrival - 0.2) / 0.8)),
        lamp: 0.55 + 0.45 * clamp((arrival - 0.6) / 0.4),
        bake: clamp((progress - 0.08) / 0.84),
    };
}

/**
 * Which of the kitchen's clips to show on this frame, so that a swap never
 * uncovers a blank or stale picture (owner, 13 Dec: it flashed). A wanted clip
 * shows once it is ready, which for a video means it has the frame it was
 * asked for; a clip no longer wanted stays up until every wanted clip has
 * been showing for a whole frame, so whatever comes in has painted first.
 */
export function clipsToShow<Clip>(wanted: ReadonlySet<Clip>, shownLastFrame: ReadonlySet<Clip>, isReady: (clip: Clip) => boolean): Set<Clip> {
    const shown = new Set<Clip>();

    for (const clip of wanted) {
        if (shownLastFrame.has(clip) || isReady(clip)) {
            shown.add(clip);
        }
    }

    const settled = [...wanted].every((clip) => shownLastFrame.has(clip));

    if (!settled) {
        for (const clip of shownLastFrame) {
            shown.add(clip);
        }
    }

    return shown;
}
