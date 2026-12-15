/**
 * Pie-Nong-Thai menu, transcribed by hand from the three menu images on
 * https://www.bestelthaiseten.nl/ (img/men_1.png, men_2.png, men_3.png), December 2026.
 *
 * Codes are the restaurant's own menu numbers (strings: '4G', '4K').
 * Prices are integer cents. English dish names are ours; the descriptions are
 * the menu's own English text. When the menu changes, edit this file and the
 * fixture in pie-nong-thai.test.ts together.
 */

export const restaurant = {
	name: 'Pie-Nong-Thai',
	phoneDisplay: '06 44 10 50 74',
	phoneTel: '+31644105074',
	address: 'Nassaukade 50A, Amsterdam',
	website: 'https://www.bestelthaiseten.nl/',
	/** Minutes after midnight, Europe/Amsterdam. */
	opensAt: 17 * 60,
	closesAt: 21 * 60 + 30,
	/** Bank details as printed under the QR codes on the menu (the SEPA QR's BIC and name). */
	bank: { name: 'PieNong Thai', iban: 'NL45ABNA0132982773', bic: 'ABNANL2A' }
} as const;

export type Variant = {
	code: string;
	/** Shown after the English name, e.g. "chicken". Null for single-version dishes. */
	labelEn: string | null;
	/** Dutch word the restaurant uses, read out on the phone, e.g. "kip". */
	labelNl: string | null;
	cents: number;
	minQty?: number;
};

export type Dish = {
	id: string;
	thaiName: string;
	englishName: string;
	descEn: string;
	variants: Variant[];
};

export type Category = {
	id: string;
	name: string;
	note?: string;
	dishes: Dish[];
};

export type MenuItem = Variant & {
	dishId: string;
	thaiName: string;
	englishName: string;
	descEn: string;
	categoryId: string;
};

type Label = readonly [en: string, nl: string];
const TOFU: Label = ['tofu', 'tofoe'];
const CHICKEN: Label = ['chicken', 'kip'];
const BEEF: Label = ['beef', 'biefstuk'];
const SHRIMP: Label = ['shrimps', 'garnalen'];
const FISH: Label = ['fish', 'vis'];
const SQUID: Label = ['squid', 'inktvis'];

function v(code: string, label: Label | null, euros: number, minQty?: number): Variant {
	return {
		code,
		labelEn: label?.[0] ?? null,
		labelNl: label?.[1] ?? null,
		cents: Math.round(euros * 100),
		...(minQty ? { minQty } : {})
	};
}

/** The common tofu / chicken / beef / shrimps set, which skips a number between chicken and beef. */
function four(codes: [string, string, string, string], prices: [number, number, number, number]): Variant[] {
	return [
		v(codes[0], TOFU, prices[0]),
		v(codes[1], CHICKEN, prices[1]),
		v(codes[2], BEEF, prices[2]),
		v(codes[3], SHRIMP, prices[3])
	];
}

const STD = [16, 17, 18.5, 20] as [number, number, number, number];
const CHEAP = [15.5, 16.5, 18, 19.5] as [number, number, number, number];

export const categories: Category[] = [
	{
		id: 'starters',
		name: 'Starters',
		dishes: [
			{
				id: 'koeng-hom-pha',
				thaiName: 'Koeng Hom Pha',
				englishName: 'Shrimp spring rolls (4)',
				descEn: 'Thai spring rolls with shrimps, four pieces',
				variants: [v('1', SHRIMP, 8)]
			},
			{
				id: 'sate-kai',
				thaiName: 'Saté Kai',
				englishName: 'Chicken satay (4 skewers)',
				descEn: 'Marinated chicken satay, four skewers',
				variants: [v('2', CHICKEN, 9)]
			},
			{
				id: 'som-tam-thai',
				thaiName: 'Som Tam Thai',
				englishName: 'Papaya salad',
				descEn: 'Thai papaya salad with vegetables and lemon',
				variants: [v('3', null, 14)]
			},
			{
				id: 'poh-pia-tod',
				thaiName: 'Poh Pia Tod',
				englishName: 'Spring rolls',
				descEn: 'Thai spring rolls, priced per piece, minimum 2',
				variants: [
					v('4G', ['vegetables', 'groenten'], 2, 2),
					v('4K', CHICKEN, 2.5, 2)
				]
			},
			{
				id: 'tod-man-pla',
				thaiName: 'Tod Man Pla',
				englishName: 'Fishcakes (4)',
				descEn: 'Fried fishcakes, four pieces',
				variants: [v('5', FISH, 8)]
			}
		]
	},
	{
		id: 'soups',
		name: 'Soups',
		dishes: [
			{
				id: 'kuai-tiew-kai',
				thaiName: 'Kuai Tiew Kai',
				englishName: 'Chicken noodle soup',
				descEn: 'Thai mini noodle soup with chicken and vegetables',
				variants: [v('6', null, 9.5)]
			},
			{
				id: 'tom-yam',
				thaiName: 'Tom Yam',
				englishName: 'Hot & sour soup',
				descEn: 'Spicy soup with mushroom and lemon',
				variants: [v('7', TOFU, 7), v('8', CHICKEN, 7.5), v('9', SHRIMP, 8), v('10', FISH, 8)]
			},
			{
				id: 'groentesoep',
				thaiName: 'Groentesoep',
				englishName: 'Vegetable soup',
				descEn: 'Soup with vegetables',
				variants: [v('11', TOFU, 7), v('12', CHICKEN, 7.5), v('13', SHRIMP, 8), v('14', FISH, 8)]
			},
			{
				id: 'tom-kha-kai',
				thaiName: 'Tom Kha Kai',
				englishName: 'Coconut soup',
				descEn: 'Mild soup with coconut milk',
				variants: [v('15', TOFU, 7), v('16', CHICKEN, 8), v('17', SHRIMP, 8.5), v('18', FISH, 8.5)]
			},
			{
				id: 'tom-yam-talay',
				thaiName: 'Tom Yam Talay',
				englishName: 'Hot & sour seafood soup',
				descEn: 'Spicy soup with mixed seafood',
				variants: [v('19', null, 10)]
			}
		]
	},
	{
		id: 'salads',
		name: 'Spicy salads',
		dishes: [
			{
				id: 'yam',
				thaiName: 'Yam',
				englishName: 'Spicy salad',
				descEn: 'Spicy salad with vegetables and lemon',
				variants: [
					v('20', ['glass noodles', 'glasnoedels'], 16.5),
					v('21', CHICKEN, 17.5),
					v('22', BEEF, 19),
					v('23', SQUID, 21),
					v('24', SHRIMP, 20.5),
					v('25', ['mixed seafood', 'zeevruchten'], 24)
				]
			},
			{
				id: 'laap',
				thaiName: 'Laap',
				englishName: 'Minced meat salad with mint',
				descEn: 'Finely chopped meat with mint and lemon',
				variants: [v('26', CHICKEN, 17.5), v('28', BEEF, 19)]
			}
		]
	},
	{
		id: 'rice',
		name: 'With white rice',
		note: 'Comes with white rice',
		dishes: [
			{
				id: 'chu-chi',
				thaiName: 'Chu Chi',
				englishName: 'Red curry sauce (seafood)',
				descEn: 'With red curry sauce',
				variants: [v('29', SHRIMP, 20), v('30', FISH, 20)]
			},
			{
				id: 'keng-paneng',
				thaiName: 'Keng Paneng',
				englishName: 'Panang curry',
				descEn: 'With coconut milk in panang curry sauce',
				variants: four(['31', '32', '34', '35'], STD)
			},
			{
				id: 'ka-prauw',
				thaiName: 'Ka Prauw',
				englishName: 'Thai basil stir-fry',
				descEn: 'With fresh Thai chilli pepper, onion and basil',
				variants: four(['36', '37', '39', '40'], STD)
			},
			{
				id: 'pad-met-ma-muang',
				thaiName: 'Pad Met Ma Muang',
				englishName: 'Cashew nut stir-fry',
				descEn: 'With vegetables and cashew nuts',
				variants: four(['41', '42', '44', '45'], STD)
			},
			{
				id: 'pad-naam-man-hoi',
				thaiName: 'Pad Naam Man Hoi',
				englishName: 'Oyster sauce stir-fry',
				descEn: 'With vegetables in oyster sauce',
				variants: four(['46', '47', '49', '50'], CHEAP)
			},
			{
				id: 'pad-ped',
				thaiName: 'Pad Ped',
				englishName: 'Red curry stir-fry with long beans',
				descEn: 'With red curry sauce and long beans',
				variants: four(['51', '52', '54', '55'], STD)
			},
			{
				id: 'pad-prik-sod',
				thaiName: 'Pad Prik Sod',
				englishName: 'Fresh chilli stir-fry',
				descEn: 'With big fresh chillis in sauce',
				variants: four(['56', '57', '59', '60'], STD)
			},
			{
				id: 'keng-khiaw-whaan',
				thaiName: 'Keng Khiaw Whaan',
				englishName: 'Green curry',
				descEn: 'With coconut milk in green curry sauce',
				variants: four(['62', '63', '65', '66'], STD)
			},
			{
				id: 'keng-ped',
				thaiName: 'Keng Ped',
				englishName: 'Red curry',
				descEn: 'With coconut milk in red curry sauce',
				variants: four(['67', '68', '70', '71'], STD)
			},
			{
				id: 'kra-thiam',
				thaiName: 'Kra Thiam',
				englishName: 'Garlic & pepper stir-fry',
				descEn: 'With garlic and peppers',
				variants: [
					...four(['72', '73', '75', '76'], STD),
					v('77', FISH, 22),
					v('78', SQUID, 21)
				]
			},
			{
				id: 'kaeng-massaman',
				thaiName: 'Kaeng Massaman',
				englishName: 'Massaman curry',
				descEn: 'With coconut milk in dark curry, potatoes and peanuts',
				variants: four(['79', '80', '81', '82'], STD)
			},
			{
				id: 'pad-khing',
				thaiName: 'Pad Khing',
				englishName: 'Ginger stir-fry',
				descEn: 'With finely sliced ginger',
				variants: four(['83', '84', '86', '87'], STD)
			},
			{
				id: 'pad-priew-wan',
				thaiName: 'Pad Priew Wan',
				englishName: 'Sweet & sour',
				descEn: 'With vegetables in sweet and sour sauce',
				variants: four(['88', '89', '91', '92'], STD)
			},
			{
				id: 'keng-karie',
				thaiName: 'Keng Karie',
				englishName: 'Yellow curry',
				descEn: 'With coconut milk in yellow curry sauce',
				variants: four(['93', '94', '96', '97'], STD)
			},
			{
				id: 'pad-pak-ruam-mit',
				thaiName: 'Pad Pak Ruam Mit',
				englishName: 'Mixed vegetable stir-fry',
				descEn: 'Fried mixed vegetables',
				variants: four(['98', '99', '101', '102'], CHEAP)
			},
			{
				id: 'kauw-pad',
				thaiName: 'Kauw Pad',
				englishName: 'Fried rice',
				descEn: 'Fried rice with vegetables',
				variants: four(['103', '104', '106', '107'], [15, 16, 17.5, 19])
			}
		]
	},
	{
		id: 'noodles',
		name: 'With noodles',
		dishes: [
			{
				id: 'pad-thai-special',
				thaiName: 'Pad Thai Pie-Nong-Thai',
				englishName: 'House special Pad Thai',
				descEn: 'Fried Thai noodles with chicken, beef, seafood and peanuts. Their speciality.',
				variants: [v('61', null, 24)]
			},
			{
				id: 'pad-thai',
				thaiName: 'Pad Thai',
				englishName: 'Pad Thai',
				descEn: 'Fried noodles with vegetables and peanuts',
				variants: four(['108', '109', '111', '112'], STD)
			},
			{
				id: 'mie-pad',
				thaiName: 'Mie Pad',
				englishName: 'Fried egg noodles',
				descEn: 'Fried noodles with eggs and vegetables',
				variants: four(['113', '114', '116', '117'], CHEAP)
			},
			{
				id: 'pad-siew',
				thaiName: 'Pad Siew',
				englishName: 'Soy fried noodles',
				descEn: 'Fried Thai noodles with vegetables',
				variants: four(['118', '119', '121', '122'], CHEAP)
			},
			{
				id: 'raad-na',
				thaiName: 'Raad Na',
				englishName: 'Noodles in gravy',
				descEn: 'Thai noodles with vegetables',
				variants: four(['123', '124', '126', '127'], STD)
			}
		]
	}
];

export const items: MenuItem[] = categories.flatMap((c) =>
	c.dishes.flatMap((d) =>
		d.variants.map((variant) => ({
			...variant,
			dishId: d.id,
			thaiName: d.thaiName,
			englishName: d.englishName,
			descEn: d.descEn,
			categoryId: c.id
		}))
	)
);

export const itemsByCode: ReadonlyMap<string, MenuItem> = new Map(items.map((i) => [i.code, i]));

export function getItem(code: string): MenuItem | undefined {
	return itemsByCode.get(code);
}

export type Protein = 'tofu' | 'chicken' | 'beef' | 'shrimp' | 'seafood' | 'veg';

const PROTEIN_BY_LABEL: Record<string, Protein> = {
	tofu: 'tofu',
	chicken: 'chicken',
	beef: 'beef',
	shrimps: 'shrimp',
	fish: 'seafood',
	squid: 'seafood',
	'mixed seafood': 'seafood',
	vegetables: 'veg'
};

/** The main protein, from the variant label. Null when the label is not a protein (or there is none). */
export function proteinOf(item: Pick<MenuItem, 'labelEn'>): Protein | null {
	return (item.labelEn && PROTEIN_BY_LABEL[item.labelEn]) || null;
}

/** "Pad Thai · chicken" */
export function itemTitle(item: Pick<MenuItem, 'englishName' | 'labelEn'>): string {
	return item.labelEn ? `${item.englishName} · ${item.labelEn}` : item.englishName;
}

function fold(s: string): string {
	return s
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();
}

const lowerCodes = new Set(items.map((i) => i.code.toLowerCase()));

/**
 * True if the query matches the code, English name, Thai name or label (accent-insensitive).
 * A query that is exactly a menu number matches only that item ("10" is #10, not #103).
 */
export function matchesQuery(item: MenuItem, query: string): boolean {
	const q = fold(query.trim());
	if (!q) return true;
	if (lowerCodes.has(q)) return item.code.toLowerCase() === q;
	const hay = fold(
		[item.code, item.englishName, item.thaiName, item.labelEn ?? '', item.labelNl ?? '', item.descEn].join(' ')
	);
	return q.split(/\s+/).every((word) => hay.includes(word));
}
