import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * TODO(trial): switches the way into the café between the three being tried
 * (owner, 23 Nov): A the walk to the door, B the arched doorway, or the
 * storefront as it was. Sets html[data-entrance], which the page's styles
 * follow (src/styles/home.css), and remembers the choice in this browser.
 * Once the owner picks one, keep it, then remove this file, its call in
 * src/home.ts and the others' markup and rules.
 */

type Entrance = 'door' | 'arch' | 'now';

const CHOICES: { entrance: Entrance; label: string }[] = [
    { entrance: 'door', label: 'A · Door' },
    { entrance: 'arch', label: 'B · Arch' },
    { entrance: 'now', label: 'Now' },
];

const STORAGE_KEY = 'scoffee:entrance-trial';

export function setUpCafeEntranceTrial(): void {
    if (!document.querySelector('[data-visit]')) {
        return;
    }

    const buttons = new Map<Entrance, HTMLButtonElement>();

    const choose = (entrance: Entrance) => {
        document.documentElement.dataset.entrance = entrance;
        // After the door or the arch, the footer is the night outside: the header turns dark over it too.
        const footer = document.querySelector('[data-site-footer]');

        if (entrance === 'now') {
            footer?.removeAttribute('data-header-tone');
        } else {
            footer?.setAttribute('data-header-tone', 'dark');
        }

        for (const [each, button] of buttons) {
            const chosen = each === entrance;

            button.setAttribute('aria-pressed', String(chosen));
            button.style.background = chosen ? '#3A2318' : 'rgb(58 35 24 / 0.08)';
            button.style.color = chosen ? '#fff' : '#3A2318';
        }

        try {
            window.localStorage.setItem(STORAGE_KEY, entrance);
        } catch {
            // Storage can be blocked: the choice then lasts until the page reloads.
        }

        // The café's section changes height.
        ScrollTrigger.refresh();
    };

    const box = document.createElement('div');

    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Try the way into the café');
    box.style.cssText = [
        'position: fixed',
        // On narrow screens, above the book's drag trial, which takes the whole width.
        `inset: auto 1rem ${window.matchMedia('(max-width: 760px)').matches ? '4.25rem' : '1rem'} auto`,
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

    const note = document.createElement('span');

    note.textContent = 'The café';
    box.append(note);

    for (const { entrance, label } of CHOICES) {
        const button = document.createElement('button');

        button.type = 'button';
        button.textContent = label;
        button.style.cssText = ['padding: 0.5rem 0.875rem', 'border: 0', 'border-radius: 999px', 'font: inherit', 'cursor: pointer'].join(';');
        button.addEventListener('click', () => choose(entrance));
        buttons.set(entrance, button);
        box.append(button);
    }

    document.body.append(box);
    choose(stored() ?? 'door');
}

function stored(): Entrance | null {
    try {
        const value = window.localStorage.getItem(STORAGE_KEY);

        return CHOICES.some(({ entrance }) => entrance === value) ? (value as Entrance) : null;
    } catch {
        return null;
    }
}
