import { describe, expect, it } from 'vitest';
import { formatAmount, formatMoney, MAX_EACH, type MenuItem, orderLines, orderMessage, orderTotal, parsePrice, sconesShort, whatsappLink, withQuantity } from './order';

const MENU: MenuItem[] = [
    { id: 'classic', name: 'Classic', price: 450 },
    { id: 'earl-grey', name: 'Earl Grey', price: 550 },
    { id: 'matcha-cream-cheese', name: 'Matcha Cream Cheese', price: 750 },
];

describe('parsePrice', () => {
    it('reads a menu price as hundredths', () => {
        expect(parsePrice('4.5')).toBe(450);
        expect(parsePrice('7')).toBe(700);
        expect(parsePrice(' 5.25 ')).toBe(525);
    });

    it('rejects anything that is not a plain price', () => {
        expect(parsePrice('')).toBeNull();
        expect(parsePrice('RM4.5')).toBeNull();
        expect(parsePrice('-4.5')).toBeNull();
        expect(parsePrice('4.555')).toBeNull();
    });
});

describe('formatAmount', () => {
    it('writes amounts like the menu, with one decimal unless it needs two', () => {
        expect(formatAmount(450)).toBe('4.5');
        expect(formatAmount(900)).toBe('9.0');
        expect(formatAmount(1450)).toBe('14.5');
        expect(formatAmount(525)).toBe('5.25');
    });
});

describe('formatMoney', () => {
    it('writes the currency straight before the amount', () => {
        expect(formatMoney(1450, 'RM')).toBe('RM14.5');
    });
});

describe('withQuantity', () => {
    it('sets a flavour without touching the others or the original', () => {
        const before = { classic: 1 };
        const after = withQuantity(before, 'earl-grey', 2);

        expect(after).toEqual({ classic: 1, 'earl-grey': 2 });
        expect(before).toEqual({ classic: 1 });
    });

    it('drops a flavour taken down to none, and never goes below none or above the most allowed', () => {
        expect(withQuantity({ classic: 1 }, 'classic', 0)).toEqual({});
        expect(withQuantity({ classic: 1 }, 'classic', -3)).toEqual({});
        expect(withQuantity({}, 'classic', MAX_EACH + 5)).toEqual({ classic: MAX_EACH });
    });
});

describe('orderLines and orderTotal', () => {
    it('lists only what is ordered, in the menu\'s order, and adds it up', () => {
        const lines = orderLines(MENU, { 'matcha-cream-cheese': 1, classic: 2 });

        expect(lines).toEqual([
            { id: 'classic', name: 'Classic', quantity: 2, amount: 900 },
            { id: 'matcha-cream-cheese', name: 'Matcha Cream Cheese', quantity: 1, amount: 750 },
        ]);
        expect(orderTotal(lines)).toEqual({ scones: 3, amount: 1650 });
    });

    it('leaves out a flavour that is no longer on the menu', () => {
        expect(orderLines(MENU, { pumpkin: 3 })).toEqual([]);
    });

    it('comes to nothing when the order is empty', () => {
        expect(orderTotal([])).toEqual({ scones: 0, amount: 0 });
    });
});

describe('sconesShort', () => {
    it('counts the scones still needed to reach the minimum, and none once it is reached', () => {
        expect(sconesShort(0, 2)).toBe(2);
        expect(sconesShort(1, 2)).toBe(1);
        expect(sconesShort(2, 2)).toBe(0);
        expect(sconesShort(5, 2)).toBe(0);
    });
});

describe('orderMessage', () => {
    it('writes out the order with its number, each line, the total in the currency and blanks for name and pickup', () => {
        const lines = orderLines(MENU, { classic: 2, 'earl-grey': 1 });

        expect(orderMessage(lines, '#4430', 'RM')).toBe(
            [
                "Hi scoffee! I'd like to order (#4430):",
                '',
                '2 × Classic — RM9.0',
                '1 × Earl Grey — RM5.5',
                '',
                'Total: RM14.5 (3 scones)',
                '',
                'Name: ',
                'Pickup date & time: ',
            ].join('\n'),
        );
    });

    it('counts a single scone as one scone', () => {
        expect(orderMessage(orderLines(MENU, { classic: 1 }), '#1', 'RM')).toContain('Total: RM4.5 (1 scone)');
    });
});

describe('whatsappLink', () => {
    it('opens the shop\'s chat, with only the digits of its number, and the message encoded', () => {
        expect(whatsappLink('+60 12-345 6789', 'Hi & bye\n2 × Classic')).toBe('https://wa.me/60123456789?text=Hi%20%26%20bye%0A2%20%C3%97%20Classic');
    });

    it('falls back to WhatsApp\'s own picker when the shop has no number yet', () => {
        expect(whatsappLink(null, 'Hi')).toBe('https://wa.me/?text=Hi');
    });

    it('opens the chat empty when there is no message', () => {
        expect(whatsappLink('60123456789')).toBe('https://wa.me/60123456789');
    });
});
