import { describe, expect, it } from 'vitest';
import { foodTotal, orderSummary, summaryText, totalsByPerson, type Line } from './totals';

let id = 0;
function line(userName: string, itemCode: string, qty: number, unitCents: number, note: string | null = null): Line {
	return { id: String(++id), userId: `u-${userName}`, userName, itemCode, qty, unitCents, note };
}

describe('totalsByPerson', () => {
	it('adds up each person and sorts by name', () => {
		const t = totalsByPerson([line('Cas', '63', 1, 1700), line('Ann', '109', 2, 1700), line('Bo', '4K', 2, 250), line('Ann', '6', 1, 950)]);
		expect(t.map((p) => p.userName)).toEqual(['Ann', 'Bo', 'Cas']);
		expect(t.map((p) => p.totalCents)).toEqual([4350, 500, 1700]);
	});

	it('returns nothing when nobody ordered', () => {
		expect(totalsByPerson([])).toEqual([]);
	});
});

describe('orderSummary', () => {
	it('adds up the same number across people and keeps notes separate', () => {
		const lines = [
			line('Ann', '109', 1, 1700),
			line('Bo', '109', 1, 1700),
			line('Cas', '109', 1, 1700, 'Extra spicy'),
			line('Dee', '109', 1, 1700, ' extra  spicy '),
			line('Bo', '4K', 2, 250)
		];
		const s = orderSummary(lines);
		expect(s.map((r) => [r.code, r.qty, r.note])).toEqual([
			['4K', 2, null],
			['109', 2, null],
			['109', 2, 'Extra spicy']
		]);
		expect(s[1]).toMatchObject({ englishName: 'Pad Thai', thaiName: 'Pad Thai', labelNl: 'kip' });
		expect(foodTotal(lines)).toBe(4 * 1700 + 500);
	});

	it('renders a copyable text block with the Dutch protein word', () => {
		const text = summaryText(orderSummary([line('Ann', '63', 1, 1700, 'no peanuts')]), 1700);
		expect(text).toBe('1x  #63  Keng Khiaw Whaan (kip)  [no peanuts]\n\nTotal €17.00');
	});
});
