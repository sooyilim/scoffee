/**
 * TODO(trial): lets the owner drag the snapshot, the title and the note on
 * each page of the about book to where they want them (22 Nov). Everything
 * starts where the page puts it (--snapshot-x/-y, --title-x/-y and
 * --note-x/-y, from 'nudges' in $snapshotPlaces, resources/views/home.blade.php).
 * Moves are kept in this browser until reset, and "Copy positions" puts them
 * on the clipboard to send back. Once they are final, set them in
 * $snapshotPlaces, then remove this file and its call in src/home.ts.
 */

interface Nudge {
    x: number;
    y: number;
}

type Part = 'snapshot' | 'title' | 'note';

type PageNudges = Partial<Record<Part, Nudge>>;

/** What can be dragged on a page, and what it is called in the copied positions. */
const PARTS: { part: Part; selector: string; name: string }[] = [
    { part: 'snapshot', selector: '.book-page__snapshot', name: 'photo' },
    { part: 'title', selector: '.book-page__title', name: 'title' },
    { part: 'note', selector: '.book-page__note', name: 'text' },
];

const STORAGE_KEY = 'scoffee:snapshot-trial';

/** How far anything may wander from its place, in shares of the page's width, so it can't be lost off the page. */
const REACH = { x: 70, y: 110 };

const STILL: Nudge = { x: 0, y: 0 };

export function setUpPageLayoutTrial(): void {
    const book = document.querySelector<HTMLElement>('[data-book]');

    if (!book) {
        return;
    }

    const pages = Array.from(book.querySelectorAll<HTMLElement>('[data-book-page]')).filter((page) => page.querySelector('.book-page__title'));
    const nudges = load();
    const placed = new Map(pages.map((page) => [page.dataset.pageLabel ?? '', placedOn(page)]));
    const at = (label: string, part: Part): Nudge => nudges[label]?.[part] ?? placed.get(label)?.[part] ?? STILL;

    const apply = (page: HTMLElement) => {
        const label = page.dataset.pageLabel ?? '';

        for (const { part } of PARTS) {
            const nudge = at(label, part);

            page.style.setProperty(`--${part}-x`, `${nudge.x}cqi`);
            page.style.setProperty(`--${part}-y`, `${nudge.y}cqi`);
        }
    };

    const style = document.createElement('style');
    const draggable = PARTS.map(({ selector }) => `.book-page ${selector}`).join(', ');
    style.textContent = `
        ${draggable} { cursor: grab; touch-action: none; }
        ${PARTS.map(({ selector }) => `.book-page ${selector}:hover`).join(', ')} { outline: 2px dashed rgb(164 80 42 / 0.7); outline-offset: 4px; }
        .is-trial-dragging { cursor: grabbing !important; outline: 2px solid rgb(164 80 42 / 0.9) !important; outline-offset: 4px; }
    `;
    document.head.append(style);

    pages.forEach((page) => {
        const label = page.dataset.pageLabel ?? '';

        apply(page);

        for (const { part, selector } of PARTS) {
            const element = page.querySelector<HTMLElement>(selector);

            if (element) {
                makeDraggable(element, page, (nudge) => {
                    nudges[label] = { ...nudges[label], [part]: nudge };
                    apply(page);
                }, () => at(label, part), () => save(nudges));
            }
        }
    });

    document.body.append(panel(pages, nudges, apply, at));
}

/** Where the page itself puts each part, before anything is dragged. */
function placedOn(page: HTMLElement): PageNudges {
    const read = (name: string) => Number.parseFloat(page.style.getPropertyValue(name)) || 0;

    return Object.fromEntries(PARTS.map(({ part }) => [part, { x: read(`--${part}-x`), y: read(`--${part}-y`) }]));
}

/** Dragging moves one part of a page; the book never sees the press, so the page doesn't turn. */
function makeDraggable(element: HTMLElement, page: HTMLElement, move: (nudge: Nudge) => void, current: () => Nudge, done: () => void): void {
    let drag: { pointerId: number; startX: number; startY: number; from: Nudge; width: number } | null = null;

    element.addEventListener('pointerdown', (event) => {
        event.stopPropagation();

        if (event.button !== 0) {
            return;
        }

        event.preventDefault();
        drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, from: current(), width: page.getBoundingClientRect().width };
        element.setPointerCapture(event.pointerId);
        element.classList.add('is-trial-dragging');
    });

    element.addEventListener('pointermove', (event) => {
        event.stopPropagation();

        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }

        const share = 100 / drag.width;

        move({
            x: round(clamp(drag.from.x + (event.clientX - drag.startX) * share, REACH.x)),
            y: round(clamp(drag.from.y + (event.clientY - drag.startY) * share, REACH.y)),
        });
    });

    const release = (event: PointerEvent) => {
        event.stopPropagation();

        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }

        drag = null;
        element.classList.remove('is-trial-dragging');
        done();
    };

    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
}

/** The floating panel: what to do, copy the positions, or put everything back. */
function panel(pages: HTMLElement[], nudges: Record<string, PageNudges>, apply: (page: HTMLElement) => void, at: (label: string, part: Part) => Nudge): HTMLElement {
    const box = document.createElement('div');
    const note = document.createElement('span');

    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Page layout (trial)');
    box.style.cssText = [
        'position: fixed',
        'inset: auto auto 1rem 1rem',
        'z-index: 1000',
        'display: flex',
        'align-items: center',
        'gap: 0.375rem',
        'padding: 0.375rem 0.375rem 0.375rem 0.875rem',
        'border-radius: 999px',
        'background: rgb(255 255 255 / 0.94)',
        'box-shadow: 0 6px 24px rgb(0 0 0 / 0.25)',
        'color: #3A2318',
        'font: 500 12px/1 system-ui, sans-serif',
    ].join(';');
    note.textContent = 'Drag the photos and words';

    const button = (text: string, onClick: (self: HTMLButtonElement) => void, filled = false) => {
        const element = document.createElement('button');

        element.type = 'button';
        element.textContent = text;
        element.style.cssText = [
            'padding: 0.5rem 0.875rem',
            'border: 0',
            'border-radius: 999px',
            `background: ${filled ? '#3A2318' : 'rgb(58 35 24 / 0.08)'}`,
            `color: ${filled ? '#fff' : '#3A2318'}`,
            'font: inherit',
            'cursor: pointer',
        ].join(';');
        element.addEventListener('click', () => onClick(element));

        return element;
    };

    const copy = button(
        'Copy positions',
        (self) => {
            const text = describe(pages, at);
            const done = (message: string) => {
                self.textContent = message;
                window.setTimeout(() => (self.textContent = 'Copy positions'), 1600);
            };

            navigator.clipboard.writeText(text).then(
                () => done('Copied ✓'),
                () => {
                    window.prompt('Copy these positions:', text);
                    done('Copy positions');
                },
            );
        },
        true,
    );

    const reset = button('Reset', () => {
        for (const key of Object.keys(nudges)) {
            delete nudges[key];
        }

        save(nudges);
        pages.forEach(apply);
    });

    box.append(note, copy, reset);

    return box;
}

/** The positions as lines to paste back: each page's number and title, then each part's nudge in shares of the page's width. */
function describe(pages: HTMLElement[], at: (label: string, part: Part) => Nudge): string {
    const lines = pages.map((page) => {
        const label = page.dataset.pageLabel ?? '';
        const title = page.querySelector('.book-page__title')?.textContent?.trim() ?? '';
        const parts = PARTS.map(({ part, name }) => {
            const nudge = at(label, part);

            return `${name} x ${nudge.x}, y ${nudge.y}`;
        });

        return `${label} ${title}: ${parts.join('; ')}`;
    });

    return ['scoffee page layout (cqi from each page’s layout)', ...lines].join('\n');
}

/** Reads the kept positions. The first trial kept only the snapshot's, as { x, y } per page; those carry over. */
function load(): Record<string, PageNudges> {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');

        if (!stored || typeof stored !== 'object') {
            return {};
        }

        return Object.fromEntries(
            Object.entries(stored as Record<string, unknown>).map(([label, value]) => {
                const isOldSnapshot = value !== null && typeof value === 'object' && 'x' in value && 'y' in value;

                return [label, isOldSnapshot ? { snapshot: value as Nudge } : (value as PageNudges)];
            }),
        );
    } catch {
        return {};
    }
}

function save(nudges: Record<string, PageNudges>): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nudges));
}

function clamp(value: number, reach: number): number {
    return Math.max(-reach, Math.min(reach, value));
}

function round(value: number): number {
    return Math.round(value * 10) / 10;
}
