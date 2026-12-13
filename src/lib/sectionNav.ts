/**
 * Which part of the home page the header's nav shows as current. Pure, so it
 * can be tested without a page; src/home.ts measures the sections and moves
 * the glass marker.
 */

export interface SectionPlace {
    /** The section's id, or '' for one without (the hero). */
    id: string;
    /** Its top edge, in pixels from the top of the screen. */
    top: number;
}

/**
 * The last linked section whose top has passed the probe line. Sections with
 * no link in the nav (the hero, the oven, the order section) are passed over,
 * so the one before them stays current, and nothing is current over the hero.
 * At the very end of the page, the last linked section, since its top may
 * never reach the line.
 */
export function currentSection(sections: readonly SectionPlace[], probe: number, linked: ReadonlySet<string>, atPageEnd = false): string | null {
    let current: string | null = null;

    for (const section of sections) {
        if (!linked.has(section.id)) {
            continue;
        }

        if (atPageEnd || section.top <= probe) {
            current = section.id;
        }
    }

    return current;
}
