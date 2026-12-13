import { formatMoney, type MenuItem, orderLines, orderMessage, orderTotal, parsePrice, type Quantities, sconesShort, whatsappLink, withQuantity } from './lib/order';

/**
 * The home page's order (#order in resources/views/home.blade.php): + on a
 * flavour card adds it, the receipt beside the menu prints a line for it, and
 * the receipt's button opens WhatsApp with the order typed out, so the
 * visitor only has to press send (owner, 23 Nov). The order is kept for the
 * visit (sessionStorage), so a look at a flavour's page and back loses
 * nothing. The sums and the message are in src/lib/order.ts.
 */

const STORAGE_KEY = 'scoffee:order';

/** How long the printer shows it is printing, in milliseconds; the paper's jolt in src/styles/home.css takes as long. */
const PRINT_MS = 460;

interface Stored {
    quantities: Quantities;
    orderNumber: string;
}

interface CardControls {
    id: string;
    add: HTMLButtonElement;
    stepper: HTMLElement;
    count: HTMLOutputElement;
}

export function setUpReceipt(): void {
    const receipt = document.querySelector<HTMLElement>('[data-receipt]');
    const lineList = receipt?.querySelector<HTMLUListElement>('[data-receipt-lines]');
    const empty = receipt?.querySelector<HTMLElement>('[data-receipt-empty]');
    const totalText = receipt?.querySelector<HTMLElement>('[data-receipt-total]');
    const numberText = receipt?.querySelector<HTMLElement>('[data-receipt-number]');
    const summary = receipt?.querySelector<HTMLElement>('[data-receipt-summary]');
    const hint = receipt?.querySelector<HTMLElement>('[data-receipt-hint]');
    const send = receipt?.querySelector<HTMLAnchorElement>('[data-receipt-send]');
    const clear = receipt?.querySelector<HTMLButtonElement>('[data-receipt-clear]');
    const status = receipt?.querySelector<HTMLElement>('[data-receipt-status]');
    const pill = document.querySelector<HTMLAnchorElement>('[data-order-pill]');

    if (!receipt || !lineList || !empty || !totalText || !numberText || !summary || !hint || !send || !clear || !status || !pill) {
        return;
    }

    const minimum = Math.max(1, Number(receipt.dataset.minimum) || 1);
    const phoneNumber = receipt.dataset.whatsapp || null;
    const currency = receipt.dataset.currency ?? '';
    const money = (hundredths: number) => formatMoney(hundredths, currency);
    const menu: MenuItem[] = [];
    const cards: CardControls[] = [];

    document.querySelectorAll<HTMLElement>('[data-order-flavour]').forEach((controls) => {
        const id = controls.dataset.orderFlavour ?? '';
        const price = parsePrice(controls.dataset.orderPrice ?? '');
        const add = controls.querySelector<HTMLButtonElement>('[data-order-add]');
        const stepper = controls.querySelector<HTMLElement>('[data-order-stepper]');
        const count = controls.querySelector<HTMLOutputElement>('[data-order-count]');
        const less = controls.querySelector<HTMLButtonElement>('[data-order-less]');
        const more = controls.querySelector<HTMLButtonElement>('[data-order-more]');

        if (!id || price === null || !add || !stepper || !count || !less || !more) {
            return;
        }

        menu.push({ id, name: controls.dataset.orderName ?? id, price });
        cards.push({ id, add, stepper, count });
        add.addEventListener('click', () => {
            change(id, 1);
            // The button gives way to the stepper; keep the keyboard where it was.
            more.focus();
        });
        more.addEventListener('click', () => change(id, 1));
        less.addEventListener('click', () => {
            change(id, -1);

            if (!quantities[id]) {
                add.focus();
            }
        });
        controls.hidden = false;
    });

    let { quantities, orderNumber } = load();
    /** What the receipt showed last, so only the lines that changed are printed again. */
    let printed: Quantities = { ...quantities };
    let printTimer = 0;
    let receiptInView = false;

    const change = (id: string, by: number) => {
        quantities = withQuantity(quantities, id, (quantities[id] ?? 0) + by);
        render(true);
    };

    const render = (animate: boolean) => {
        const lines = orderLines(menu, quantities);
        const total = orderTotal(lines);
        const short = sconesShort(total.scones, minimum);

        cards.forEach(({ id, add, stepper, count }) => {
            const quantity = quantities[id] ?? 0;

            add.hidden = quantity > 0;
            stepper.hidden = quantity === 0;
            count.value = String(quantity);
        });

        lineList.replaceChildren(
            ...lines.map((line) => {
                const item = document.createElement('li');

                item.className = 'receipt__line';
                item.innerHTML = '<span class="receipt__qty"></span><span class="receipt__item"></span><span class="receipt__amount"></span>';
                item.children[0].textContent = `${line.quantity}×`;
                item.children[1].textContent = line.name;
                item.children[2].textContent = money(line.amount);
                item.classList.toggle('is-new', animate && printed[line.id] !== line.quantity);

                return item;
            }),
        );
        empty.hidden = lines.length > 0;
        clear.hidden = lines.length === 0;
        totalText.textContent = money(total.amount);
        numberText.textContent = orderNumber;
        summary.textContent = lines.length > 0 ? `${total.scones} ${total.scones === 1 ? 'scone' : 'scones'} in your order, ${money(total.amount)} in all.` : '';

        hint.hidden = lines.length === 0 || short === 0;
        hint.textContent = `Add ${short} more ${short === 1 ? 'scone' : 'scones'} to order.`;

        send.href = lines.length > 0 ? whatsappLink(phoneNumber, orderMessage(lines, orderNumber, currency)) : whatsappLink(phoneNumber);

        if (short > 0) {
            send.setAttribute('aria-disabled', 'true');
        } else {
            send.removeAttribute('aria-disabled');
        }

        pill.textContent = `Your order · ${total.scones} ${total.scones === 1 ? 'scone' : 'scones'} · ${money(total.amount)}`;
        pill.hidden = lines.length === 0 || receiptInView;

        if (animate && JSON.stringify(printed) !== JSON.stringify(quantities)) {
            print();
        }

        printed = { ...quantities };
        save({ quantities, orderNumber });
    };

    /** The printer's light blinks and the paper jolts out while a line prints. */
    const print = () => {
        window.clearTimeout(printTimer);
        receipt.classList.remove('is-printing');
        // Restart the jolt if a line is added while the last one is still printing.
        void receipt.offsetWidth;
        receipt.classList.add('is-printing');
        status.textContent = 'Printing';
        printTimer = window.setTimeout(() => {
            receipt.classList.remove('is-printing');
            status.textContent = 'Ready';
        }, PRINT_MS);
    };

    clear.addEventListener('click', () => {
        quantities = {};
        orderNumber = newOrderNumber();
        render(true);
        send.focus();
    });

    // Too few scones: nothing opens, and the line saying how many more are needed gives a shake.
    send.addEventListener('click', (event) => {
        if (send.getAttribute('aria-disabled') !== 'true') {
            return;
        }

        event.preventDefault();

        if (hint.hidden) {
            hint.hidden = false;
        }

        hint.classList.remove('is-nudged');
        void hint.offsetWidth;
        hint.classList.add('is-nudged');
    });

    new IntersectionObserver(([entry]) => {
        receiptInView = entry.isIntersecting;
        pill.hidden = receiptInView || Object.keys(quantities).length === 0;
    }).observe(receipt);

    render(false);
}

function newOrderNumber(): string {
    return `#${1000 + Math.floor(Math.random() * 9000)}`;
}

/** The order kept for this visit, or a fresh one. */
function load(): Stored {
    try {
        const stored: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');

        if (stored && typeof stored === 'object' && 'quantities' in stored && 'orderNumber' in stored && typeof stored.orderNumber === 'string') {
            const quantities = Object.fromEntries(
                Object.entries(stored.quantities as Record<string, unknown>).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && entry[1] > 0),
            );

            return { quantities, orderNumber: stored.orderNumber };
        }
    } catch {
        // Unreadable: start a fresh order.
    }

    return { quantities: {}, orderNumber: newOrderNumber() };
}

function save(order: Stored): void {
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(order));
    } catch {
        // Storage refused (private browsing): the order still works, it just won't survive a reload.
    }
}
