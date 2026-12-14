import { describe, expect, it } from 'vitest';
import { foodTotal, phoneScript, phoneScriptText, totalsByPerson, type Line } from './totals';

let id = 0;
function line(userName: string, itemCode: string, qty: number, unitCents: number, note: string | null = null): Line {
	return { id: String(++id), userId: `u-${userName}`, userName, itemCode, qty, unitCents, note };
}

describe('totalsByPerson', () => {
	it('gives the whole delivery fee to a single person', () => {
		const [p] = totalsByPerson([line('Ann', '109', 1, 1700)], 300);
		expect(p).toMatchObject({ subtotalCents: 1700, deliveryCents: 300, totalCents: 2000 });
	});

	it('splits delivery evenly between three people', () => {
		const t = totalsByPerson([line('Cas', '63', 1, 1700), line('Ann', '109', 2, 1700), line('Bo', '4K', 2, 250)], 300);
		expect(t.map((p) => p.userName)).toEqual(['Ann', 'Bo', 'Cas']);
		expect(t.map((p) => p.deliveryCents)).toEqual([100, 100, 100]);
		expect(t.map((p) => p.totalCents)).toEqual([3500, 600, 1800]);
	});

	it('hands out leftover cents so shares add up exactly', () => {
		const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
		const t = totalsByPerson(names.map((n) => line(n, '6', 1, 950)), 300);
		expect(t.reduce((s, p) => s + p.deliveryCents, 0)).toBe(300);
		expect(t.map((p) => p.deliveryCents)).toEqual([43, 43, 43, 43, 43, 43, 42]);
	});

	it('charges no delivery for pickup', () => {
		const t = totalsByPerson([line('Ann', '109', 1, 1700)], 0);
		expect(t[0].totalCents).toBe(1700);
	});

	it('returns nothing when nobody ordered', () => {
		expect(totalsByPerson([], 300)).toEqual([]);
	});
});

describe('phoneScript', () => {
	it('adds up the same number across people and keeps notes separate', () => {
		const lines = [
			line('Ann', '109', 1, 1700),
			line('Bo', '109', 1, 1700),
			line('Cas', '109', 1, 1700, 'Extra spicy'),
			line('Dee', '109', 1, 1700, ' extra  spicy '),
			line('Bo', '4K', 2, 250)
		];
		const s = phoneScript(lines);
		expect(s.map((r) => [r.code, r.qty, r.note])).toEqual([
			['4K', 2, null],
			['109', 2, null],
			['109', 2, 'Extra spicy']
		]);
		expect(s[1]).toMatchObject({ englishName: 'Pad Thai', thaiName: 'Pad Thai', labelNl: 'kip' });
		expect(foodTotal(lines)).toBe(4 * 1700 + 500);
	});

	it('renders a copyable text block with the Dutch protein word', () => {
		const text = phoneScriptText(phoneScript([line('Ann', '63', 1, 1700, 'no peanuts')]), 2000, 'delivery');
		expect(text).toBe('1x  #63  Keng Khiaw Whaan (kip)  [no peanuts]\n\nDelivery · total €20.00');
	});
});
