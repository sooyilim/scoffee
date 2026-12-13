import { gsap } from 'gsap';
import type { AboutBook } from './aboutBook';

/** Where the book starts: lying back as if on a table, a little low and small. */
const LYING = { opacity: 0, y: 70, rotateX: 34, scale: 0.92 };

/**
 * The book's arrival as the About section comes up (owner, 22–23 Nov). It
 * rises from lying on the table to face the visitor, then the pages read and
 * still to come fan out from under it, and the dots come in under it. It
 * follows the scroll, starting as soon as the section's top comes up from the
 * foot of the screen, so the book is already rising in the dark under the
 * hero, and it is standing by the time the section nears the top. Once it has
 * stood up it stays up. Call it only with full motion, once ScrollTrigger is
 * registered (src/home.ts); it returns a clean-up that leaves the book as it
 * would be without it.
 */
export function playBookArrival({ book, controls, spreadFans }: AboutBook): () => void {
    const section = book.closest<HTMLElement>('[data-about]') ?? book;
    const fans = { spread: 0 };

    spreadFans(0);
    gsap.set(book, { ...LYING, transformPerspective: 1800, transformOrigin: '50% 100%' });
    gsap.set(controls, { opacity: 0, y: 12 });

    const arrival = gsap
        .timeline({
            scrollTrigger: {
                trigger: section,
                // From when the book's top starts to show to when the section nears the top.
                start: 'top 85%',
                end: 'top 20%',
                // A little smoothing, so a flick of the wheel glides.
                scrub: 0.6,
            },
            // Up for good: the scroll lets go of it, and it is left as the page lays it out.
            onComplete: () => {
                arrival.scrollTrigger?.kill();
                gsap.set([book, controls], { clearProps: 'transform,opacity' });
                spreadFans(1);
            },
        })
        .to(book, { opacity: 1, duration: 0.6, ease: 'none' }, 0)
        .to(book, { y: 0, rotateX: 0, scale: 1, duration: 1.4, ease: 'power1.out' }, 0)
        .to(fans, { spread: 1, duration: 1.1, ease: 'power2.inOut', onUpdate: () => spreadFans(fans.spread) }, 0.55)
        .to(controls, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 1.1);

    return () => {
        arrival.scrollTrigger?.kill();
        arrival.kill();
        gsap.set([book, controls], { clearProps: 'transform,opacity' });
        spreadFans(1);
    };
}
