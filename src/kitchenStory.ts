import { arrivalProgress, glider, pinnedProgress, scrubTo, wake, whileNearScreen } from './lib/scrollStage';
import { BOWL_SLIDE, clipsToShow, MAKING_SECTION_VH, makingFrame, makingProgress, mixingShotPose, ovenFrame, placeFilm } from './lib/kitchenTimeline';

/**
 * The home page's kitchen (#story) and oven (#oven), played by the scroll.
 * Each is a tall section whose stage sticks to the screen while the page
 * scrolls through it; the films follow one smoothed progress, so a flick of
 * the wheel glides rather than jumps. Without JavaScript, or for visitors who
 * ask for less motion, both stay still pictures with their words.
 */

const FULL_MOTION = '(prefers-reduced-motion: no-preference)';

/** Phones and tablets held upright close in on the bowl. Keep in step with the media query in src/styles/home.css. */
const CLOSE_UP = '(max-width: 820px)';

/** One frame of the making films (48 fps), in seconds. */
const FILM_FRAME = 1 / 48;

/** The mixing loop starts on the frame that best matches the end of the mixing shot. */
const LOOP_ENTRY = 70 / 48;

/** How far above its place the mixer starts, in film pixels. */
const MIXER_DROP = 460;

/** How long, in seconds, a clip going out waits for the one coming in before giving way anyway (a film that won't load). */
const SWAP_PATIENCE = 0.5;

/** The oven section is this tall, in screen heights: the oven holds still, baking, for all but one of them. */
const OVEN_LENGTH = 2.6;

export function setUpKitchen(): void {
    if (!window.matchMedia(FULL_MOTION).matches) {
        return;
    }

    setUpMaking();
    setUpOven();
}

function setUpMaking(): void {
    const section = document.querySelector<HTMLElement>('[data-making]');
    const stage = section?.querySelector<HTMLElement>('[data-making-stage]');
    const film = section?.querySelector<HTMLElement>('[data-making-film]');
    const pour = section?.querySelector<HTMLVideoElement>('[data-making-pour]');
    const mixer = section?.querySelector<HTMLElement>('[data-making-mixer]');
    const mix = section?.querySelector<HTMLVideoElement>('[data-making-mix]');
    const loop = section?.querySelector<HTMLVideoElement>('[data-making-loop]');
    const hint = section?.querySelector<HTMLElement>('[data-making-hint]');

    if (!section || !stage || !film || !pour || !mixer || !mix || !loop || !hint) {
        return;
    }

    const copies = Array.from(section.querySelectorAll<HTMLElement>('[data-making-copy]'));
    const clips: HTMLElement[] = [pour, mixer, mix, loop];
    const closeUp = window.matchMedia(CLOSE_UP);
    const glide = glider();
    let looping = false;
    let shown = new Set<HTMLElement>(clips);
    let waiting = 0;

    section.classList.add('is-scrubbed');
    section.style.blockSize = `${MAKING_SECTION_VH}svh`;
    wake([pour, mix, loop]);

    const setLooping = (on: boolean) => {
        if (on === looping) {
            return;
        }

        looping = on;

        if (on) {
            loop.currentTime = LOOP_ENTRY;
            loop.play().catch(() => {
                // Refused: the loop's frame still shows, standing still.
            });
        } else {
            loop.pause();
        }
    };

    whileNearScreen(section, (seconds) => {
        const screen = { width: stage.clientWidth, height: stage.clientHeight };
        // The film starts while the kitchen is still sliding up over the book, not once it fills the screen.
        const frame = makingFrame(glide(makingProgress(section.getBoundingClientRect().top, screen.height), seconds));
        const place = placeFilm(screen, frame.slide, closeUp.matches);
        const wanted = new Set<HTMLElement>();

        film.style.transform = `translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px) scale(${place.scale.toFixed(4)})`;

        if (frame.pour !== null) {
            wanted.add(pour);
            scrubTo(pour, frame.pour, FILM_FRAME);
            pour.style.transform = `translate(${(BOWL_SLIDE.x * frame.slide).toFixed(1)}px, ${(BOWL_SLIDE.y * frame.slide).toFixed(1)}px) scale(${(1 + (BOWL_SLIDE.scale - 1) * frame.slide).toFixed(4)})`;
        }

        // The mixer drops in to exactly the mixing shot's first frame, which then takes over. It starts while the bowl is still gliding, and keeps over it.
        if (frame.mixer !== null) {
            const pose = mixingShotPose(frame.slide);
            const drop = -MIXER_DROP * (1 - frame.mixer) ** 2 * pose.scale;

            wanted.add(mixer);
            mixer.style.transform = `translate(${pose.x.toFixed(1)}px, ${(pose.y + drop).toFixed(1)}px) scale(${pose.scale.toFixed(4)})`;
        }

        if (frame.mix !== null) {
            wanted.add(mix);
            scrubTo(mix, frame.mix, FILM_FRAME);
        }

        if (frame.looping) {
            wanted.add(loop);
        }

        setLooping(frame.looping);

        // A clip coming in waits for its frame while the one going out stays up, so a swap never flashes; back from far away, all at once.
        const settled = [...wanted].every((clip) => shown.has(clip));

        waiting = settled ? 0 : waiting + seconds;

        shown =
            seconds === Infinity || waiting > SWAP_PATIENCE
                ? wanted
                : clipsToShow(wanted, shown, (clip) => !(clip instanceof HTMLVideoElement) || hasFrame(clip));
        clips.forEach((clip) => clip.classList.toggle('is-hidden', !shown.has(clip)));

        copies.forEach((copy) => copy.classList.toggle('is-shown', copy.dataset.makingCopy === frame.copy));
        hint.style.opacity = frame.hint ? '1' : '0';
    });
}

/** A video has a picture to show for the time it was set to: not still seeking, and that frame decoded. */
function hasFrame(video: HTMLVideoElement): boolean {
    return !video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
}

function setUpOven(): void {
    const section = document.querySelector<HTMLElement>('[data-oven]');
    const panel = section?.querySelector<HTMLElement>('[data-oven-panel]');
    const video = section?.querySelector<HTMLVideoElement>('[data-oven-video]');
    const percent = section?.querySelector<HTMLElement>('[data-oven-percent]');
    const status = section?.querySelector<HTMLElement>('[data-oven-status]');
    const meter = section?.querySelector<HTMLElement>('[data-oven-meter]');

    if (!section || !panel || !video || !percent || !status || !meter) {
        return;
    }

    const glide = glider();
    const bakingLabel = status.dataset.baking ?? 'Baking';
    const doneLabel = status.textContent ?? 'Golden';

    section.classList.add('is-scrubbed');
    section.style.blockSize = `${OVEN_LENGTH * 100}svh`;

    // The bake starts from the cut dough, not the golden picture shown without JavaScript.
    if (video.dataset.rawPoster) {
        video.poster = video.dataset.rawPoster;
    }

    wake([video]);

    whileNearScreen(section, (seconds) => {
        const screenHeight = window.innerHeight;
        // One glided position runs through the arrival (0 to 1) and then the hold (1 to 2).
        const arrivalNow = arrivalProgress(section, screenHeight);
        const position = glide(arrivalNow + pinnedProgress(section, screenHeight), seconds);
        const frame = ovenFrame(Math.min(1, position), Math.max(0, position - 1));
        const baked = Math.round(frame.bake * 100);

        panel.style.setProperty('--zoom', frame.zoom.toFixed(4));
        panel.style.setProperty('--lamp', frame.lamp.toFixed(3));
        panel.style.setProperty('--bake', frame.bake.toFixed(4));
        scrubTo(video, frame.bake, FILM_FRAME);

        if (percent.textContent !== String(baked)) {
            percent.textContent = String(baked);
            meter.setAttribute('aria-valuenow', String(baked));
            status.textContent = baked < 100 ? bakingLabel : doneLabel;
        }
    });
}
