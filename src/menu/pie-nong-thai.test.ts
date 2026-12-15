import { describe, expect, it } from 'vitest';
import { categories, getItem, items, itemTitle, matchesQuery, proteinOf } from './pie-nong-thai';

// Every number and price as printed on the menu images (euros). Entered separately
// from the module so a slip in the helper tables shows up here.
const PRINTED: Record<string, number> = {
	'1': 8, '2': 9, '3': 14, '4G': 2, '4K': 2.5, '5': 8,
	'6': 9.5, '7': 7, '8': 7.5, '9': 8, '10': 8, '11': 7, '12': 7.5, '13': 8, '14': 8,
	'15': 7, '16': 8, '17': 8.5, '18': 8.5, '19': 10,
	'20': 16.5, '21': 17.5, '22': 19, '23': 21, '24': 20.5, '25': 24, '26': 17.5, '28': 19,
	'29': 20, '30': 20, '31': 16, '32': 17, '34': 18.5, '35': 20,
	'36': 16, '37': 17, '39': 18.5, '40': 20, '41': 16, '42': 17, '44': 18.5, '45': 20,
	'46': 15.5, '47': 16.5, '49': 18, '50': 19.5, '51': 16, '52': 17, '54': 18.5, '55': 20,
	'56': 16, '57': 17, '59': 18.5, '60': 20, '61': 24, '62': 16, '63': 17, '65': 18.5, '66': 20,
	'67': 16, '68': 17, '70': 18.5, '71': 20,
	'72': 16, '73': 17, '75': 18.5, '76': 20, '77': 22, '78': 21,
	'79': 16, '80': 17, '81': 18.5, '82': 20, '83': 16, '84': 17, '86': 18.5, '87': 20,
	'88': 16, '89': 17, '91': 18.5, '92': 20, '93': 16, '94': 17, '96': 18.5, '97': 20,
	'98': 15.5, '99': 16.5, '101': 18, '102': 19.5, '103': 15, '104': 16, '106': 17.5, '107': 19,
	'108': 16, '109': 17, '111': 18.5, '112': 20, '113': 15.5, '114': 16.5, '116': 18, '117': 19.5,
	'118': 15.5, '119': 16.5, '121': 18, '122': 19.5, '123': 16, '124': 17, '126': 18.5, '127': 20
};

describe('menu', () => {
	it('has exactly the printed numbers and prices', () => {
		const actual = Object.fromEntries(items.map((i) => [i.code, i.cents / 100]));
		expect(actual).toEqual(PRINTED);
	});

	it('has unique codes', () => {
		expect(new Set(items.map((i) => i.code)).size).toBe(items.length);
	});

	it('uses whole positive cents', () => {
		for (const i of items) {
			expect(Number.isInteger(i.cents)).toBe(true);
			expect(i.cents).toBeGreaterThan(0);
		}
	});

	it('gives every item a number, English name and Thai name', () => {
		for (const i of items) {
			expect(i.code.trim()).not.toBe('');
			expect(i.englishName.trim()).not.toBe('');
			expect(i.thaiName.trim()).not.toBe('');
		}
	});

	it('labels every variant of a multi-version dish in English and Dutch', () => {
		for (const c of categories)
			for (const d of c.dishes)
				if (d.variants.length > 1)
					for (const v of d.variants) {
						expect(v.labelEn, `${d.thaiName} ${v.code}`).toBeTruthy();
						expect(v.labelNl, `${d.thaiName} ${v.code}`).toBeTruthy();
					}
	});

	it('requires at least 2 of the per-piece spring rolls', () => {
		expect(getItem('4G')?.minQty).toBe(2);
		expect(getItem('4K')?.minQty).toBe(2);
	});

	it('formats titles and searches by number, English, Thai and accent-free text', () => {
		const padThaiChicken = getItem('109')!;
		expect(itemTitle(padThaiChicken)).toBe('Pad Thai · chicken');
		expect(matchesQuery(padThaiChicken, '109')).toBe(true);
		expect(matchesQuery(padThaiChicken, 'pad thai chicken')).toBe(true);
		expect(matchesQuery(getItem('63')!, 'green curry')).toBe(true);
		expect(matchesQuery(getItem('63')!, 'khiaw')).toBe(true);
		expect(matchesQuery(getItem('2')!, 'sate')).toBe(true);
		expect(matchesQuery(getItem('63')!, 'pad thai')).toBe(false);
		// An exact number does not also match longer numbers by substring.
		expect(items.filter((i) => matchesQuery(i, '10')).map((i) => i.code)).toEqual(['10']);
		expect(items.filter((i) => matchesQuery(i, '4g')).map((i) => i.code)).toEqual(['4G']);
		// Not a menu number on its own, so it still finds every code containing it.
		expect(items.filter((i) => matchesQuery(i, '4')).map((i) => i.code)).toEqual(expect.arrayContaining(['4G', '4K', '14', '104']));
	});

	it('knows the protein of every labelled variant that has one', () => {
		expect(['107', '108', '109', '111', '112', '5', '78', '25', '4G', '20', '6'].map((c) => proteinOf(getItem(c)!))).toEqual([
			'shrimp', 'tofu', 'chicken', 'beef', 'shrimp', 'seafood', 'seafood', 'seafood', 'veg', null, null
		]);
		const labels = new Set(items.map((i) => i.labelEn).filter(Boolean));
		const unknown = [...labels].filter((l) => !proteinOf({ labelEn: l }));
		expect(unknown).toEqual(['glass noodles']);
	});
});
