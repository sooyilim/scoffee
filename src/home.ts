import { gsap } from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { setUpAboutBook } from './aboutBook';
import { playBookArrival } from './aboutBookArrival';
import { pageTurnEffects } from './aboutBookEffects';
import { setUpCafeEntrance } from './cafeEntrance';
import { setUpCafeEntranceTrial } from './cafeEntranceTrial';
import { setUpKitchen } from './kitchenStory';
import { setUpPageLayoutTrial } from './pageLayoutTrial';
import { setUpReceipt } from './receipt';
import { currentSection } from './lib/sectionNav';

/**
 * Motion for the scrolling home page (resources/views/home.blade.php). The page
 * is complete without it: this only gathers the header into a glass pill that
 * marks the part of the page in view, eases the in-page links, reveals sections
 * as they arrive, brings in and turns the pages of the About book
 * (src/aboutBook.ts, src/aboutBookArrival.ts), plays
 * the kitchen and the oven along with the scroll (src/kitchenStory.ts), takes
 * the order on the receipt beside the menu (src/receipt.ts), walks up to the
 * café's door or through its arch (src/cafeEntrance.ts, being tried), and
 * plays the storefront loop while it is on screen. Visitors
 * who ask for less motion get plain jumps, pages that change without turning,
 * and still pictures.
 */

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const FULL_MOTION = '(prefers-reduced-motion: no-preference)';

/** How far down the page the header gathers into its glass pill, in pixels. */
const HEADER_SOLID_AFTER = 8;

/** A section is the one in view once its top passes this share of the screen's height. */
const SECTION_PROBE = 0.4;

const motion = gsap.matchMedia();

setUpHeader();
setUpInPageLinks();
setUpReveals();
const aboutBook = setUpAboutBook(pageTurnEffects());

if (aboutBook) {
    motion.add(FULL_MOTION, () => playBookArrival(aboutBook));
}

setUpKitchen();
setUpReceipt();
// TODO(trial): remove once the owner has picked the way into the café.
setUpCafeEntranceTrial();
setUpCafeEntrance();
// After the book and the kitchen, which change how tall their sections are.
setUpSectionNav();
setUpStorefrontLoop();
// TODO(trial): remove once the owner has placed the snapshots and words on the book's pages.
setUpPageLayoutTrial();

/**
 * The header gathers into a floating glass pill once the page has left the
 * top, and turns to dark glass while a dark section (data-header-tone="dark")
 * is under it. Looking at what is actually painted under the header copes
 * with the about book holding still while the kitchen slides over it. The
 * pill is exactly as wide as what it holds, so the nav and the button are
 * measured for it.
 */
function setUpHeader(): void {
    const header = document.querySelector<HTMLElement>('[data-site-header]');

    if (!header) {
        return;
    }

    const nav = header.querySelector<HTMLElement>('.site-header__nav');
    const checkout = header.querySelector<HTMLElement>('.button--small');

    const measure = () => {
        header.style.setProperty('--header-nav-w', `${Math.ceil(nav?.offsetWidth ?? 0)}px`);
        header.style.setProperty('--header-button-w', `${Math.ceil(checkout?.offsetWidth ?? 0)}px`);
    };

    measure();
    document.fonts.ready.then(measure);

    const resizes = new ResizeObserver(measure);

    for (const element of [nav, checkout]) {
        if (element) {
            resizes.observe(element);
        }
    }

    onScrollFrame(() => {
        header.classList.toggle('is-scrolled', window.scrollY > HEADER_SOLID_AFTER);

        const bounds = header.getBoundingClientRect();
        const under = document.elementsFromPoint(window.innerWidth / 2, bounds.top + bounds.height / 2).find((element) => !header.contains(element));

        header.classList.toggle('is-on-dark', Boolean(under?.closest('[data-header-tone="dark"]')));
    });
}

/**
 * The nav marks the part of the page in view: a glass marker sits under its
 * link and, as the page scrolls on, glides to the next one, stretching ahead
 * and then settling (src/styles/home.css). The oven counts as how it's made
 * and ordering as the flavours, since they have no links of their own.
 */
function setUpSectionNav(): void {
    const nav = document.querySelector<HTMLElement>('[data-site-header] .site-header__nav');
    const marker = nav?.querySelector<HTMLElement>('[data-nav-marker]');

    if (!nav || !marker) {
        return;
    }

    const links = new Map(Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'), (link) => [link.hash.slice(1), link]));
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section, main > .home-stack > section'));
    const linked = new Set(links.keys());
    let current: HTMLAnchorElement | null = null;

    const place = (link: HTMLAnchorElement, glide: boolean) => {
        if (!glide) {
            marker.classList.add('is-placing');
        }

        marker.style.setProperty('--marker-start', `${link.offsetLeft}px`);
        marker.style.setProperty('--marker-end', `${nav.clientWidth - link.offsetLeft - link.offsetWidth}px`);

        if (!glide) {
            // Let the new place take effect before the glide comes back on.
            void marker.offsetWidth;
            marker.classList.remove('is-placing');
        }
    };

    const show = (link: HTMLAnchorElement | null) => {
        if (link === current) {
            return;
        }

        const previous = current;

        current = link;
        for (const each of links.values()) {
            if (each === link) {
                each.setAttribute('aria-current', 'true');
            } else {
                each.removeAttribute('aria-current');
            }
        }

        if (!link) {
            marker.classList.remove('is-shown');

            return;
        }

        const glide = previous !== null && marker.classList.contains('is-shown');

        marker.classList.toggle('is-going-back', previous !== null && link.offsetLeft < previous.offsetLeft);
        place(link, glide);
        marker.classList.add('is-shown');
    };

    new ResizeObserver(() => {
        if (current) {
            place(current, false);
        }
    }).observe(nav);

    onScrollFrame(() => {
        const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        const places = sections.map((section) => ({ id: section.id, top: section.getBoundingClientRect().top }));
        const id = currentSection(places, window.innerHeight * SECTION_PROBE, linked, atPageEnd);

        show(id ? (links.get(id) ?? null) : null);
    });
}

/** Runs a callback now, then at most once a frame while the page scrolls or resizes. */
function onScrollFrame(callback: () => void): void {
    let queued = false;

    const queue = () => {
        if (!queued) {
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                callback();
            });
        }
    };

    callback();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
}

/**
 * Links to a section of the page glide there instead of jumping, then move
 * focus to the section so keyboard and screen reader users land with it.
 */
function setUpInPageLinks(): void {
    motion.add(FULL_MOTION, () => {
        const glide = (event: MouseEvent) => {
            const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
            const target = link && link.hash.length > 1 ? document.getElementById(link.hash.slice(1)) : null;

            if (!target || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }

            event.preventDefault();
            gsap.to(window, {
                scrollTo: { y: target, offsetY: target.id === 'main' ? 0 : headerHeight() },
                duration: 1.1,
                ease: 'power2.inOut',
                onComplete: () => {
                    target.setAttribute('tabindex', '-1');
                    target.focus({ preventScroll: true });
                },
            });
        };

        document.addEventListener('click', glide);

        return () => document.removeEventListener('click', glide);
    });
}

function headerHeight(): number {
    return document.querySelector<HTMLElement>('[data-site-header]')?.offsetHeight ?? 0;
}

/** Sections and flavour cards rise into place as they reach the screen, a few at a time. */
function setUpReveals(): void {
    motion.add(FULL_MOTION, () => {
        const targets = gsap.utils.toArray<HTMLElement>('[data-reveal]');

        gsap.set(targets, { opacity: 0, y: 40 });

        ScrollTrigger.batch(targets, {
            start: 'top 88%',
            once: true,
            onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }),
        });
    });
}

/** The storefront loop plays only while it is on screen, and never with reduced motion. */
function setUpStorefrontLoop(): void {
    const video = document.querySelector<HTMLVideoElement>('[data-visit-video]');

    if (!video) {
        return;
    }

    motion.add(FULL_MOTION, () => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    video.play().catch(() => {
                        // Autoplay refused: the poster stays, which is the same storefront.
                    });
                } else {
                    video.pause();
                }
            },
            { threshold: 0.25 },
        );

        observer.observe(video);

        return () => {
            observer.disconnect();
            video.pause();
        };
    });
}
