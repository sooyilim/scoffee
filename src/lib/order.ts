/**
 * The order on the home page's receipt (src/receipt.ts): what is in it, what
 * it comes to, and the message that opens in WhatsApp so the visitor only has
 * to press send. There is no DOM here. Amounts are whole hundredths (4.5 is
 * 450), so totals never pick up floating-point dust.
 */

/** A flavour that can be ordered, as its menu card states it. */
export interface MenuItem {
    id: string;
    name: string;
    /** In hundredths. */
    price: number;
}

/** How many of each flavour, by id. A flavour that is not in the order has no entry. */
export type Quantities = Record<string, number>;

export interface OrderLine {
    id: string;
    name: string;
    quantity: number;
    /** In hundredths. */
    amount: number;
}

export interface OrderTotal {
    scones: number;
    /** In hundredths. */
    amount: number;
}

/** The most of one flavour a single order can hold. */
export const MAX_EACH = 20;

/** A price as the menu writes it ("4.5"), in hundredths, or null when it is not a price. */
export function parsePrice(text: string): number | null {
    const trimmed = text.trim();

    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
        return null;
    }

    return Math.round(Number(trimmed) * 100);
}

/** An amount as the menu writes prices: no currency and one decimal (9.0, 14.5), two only when it needs them. */
export function formatAmount(hundredths: number): string {
    return (hundredths / 100).toFixed(hundredths % 10 === 0 ? 1 : 2);
}

/** An amount with its currency written straight before it, as Malaysian prices are (RM14.5). */
export function formatMoney(hundredths: number, currency: string): string {
    return `${currency}${formatAmount(hundredths)}`;
}

/** The quantities with one flavour set to a new count, kept between none and MAX_EACH. */
export function withQuantity(quantities: Quantities, id: string, quantity: number): Quantities {
    const next = { ...quantities };
    const kept = Math.max(0, Math.min(MAX_EACH, Math.round(quantity)));

    if (kept === 0) {
        delete next[id];
    } else {
        next[id] = kept;
    }

    return next;
}

/** The order's lines, in the menu's order, leaving out flavours not in it and anything no longer on the menu. */
export function orderLines(menu: readonly MenuItem[], quantities: Quantities): OrderLine[] {
    return menu
        .filter((item) => (quantities[item.id] ?? 0) > 0)
        .map((item) => {
            const quantity = quantities[item.id];

            return { id: item.id, name: item.name, quantity, amount: item.price * quantity };
        });
}

export function orderTotal(lines: readonly OrderLine[]): OrderTotal {
    return lines.reduce((total, line) => ({ scones: total.scones + line.quantity, amount: total.amount + line.amount }), { scones: 0, amount: 0 });
}

/** How many more scones the order needs before it can be sent. */
export function sconesShort(scones: number, minimum: number): number {
    return Math.max(0, minimum - scones);
}

/** The message the visitor sends, with blanks at the end for the details only they know. */
export function orderMessage(lines: readonly OrderLine[], orderNumber: string, currency: string): string {
    const total = orderTotal(lines);

    return [
        `Hi scoffee! I'd like to order (${orderNumber}):`,
        '',
        ...lines.map((line) => `${line.quantity} × ${line.name} — ${formatMoney(line.amount, currency)}`),
        '',
        `Total: ${formatMoney(total.amount, currency)} (${total.scones} ${total.scones === 1 ? 'scone' : 'scones'})`,
        '',
        'Name: ',
        'Pickup date & time: ',
    ].join('\n');
}

/**
 * A WhatsApp click-to-chat link that opens the shop's chat, with the message
 * typed in when there is one. Without a number it opens WhatsApp's own
 * picker, so the message can be tried before the shop's number is set.
 */
export function whatsappLink(phoneNumber: string | null, message = ''): string {
    const chat = `https://wa.me/${(phoneNumber ?? '').replace(/\D/g, '')}`;

    return message === '' ? chat : `${chat}?text=${encodeURIComponent(message)}`;
}
