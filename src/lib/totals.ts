import { getItem, items } from '@/menu/pie-nong-thai';

export type Line = {
	id: string;
	userId: string;
	userName: string;
	itemCode: string;
	qty: number;
	unitCents: number;
	note: string | null;
};

export type PersonTotal = {
	userId: string;
	userName: string;
	lines: Line[];
	totalCents: number;
};

/** Per-person totals, alphabetical by name. */
export function totalsByPerson(lines: Line[]): PersonTotal[] {
	const byUser = new Map<string, Line[]>();
	for (const line of lines) {
		const list = byUser.get(line.userId) ?? [];
		list.push(line);
		byUser.set(line.userId, list);
	}
	return [...byUser.values()]
		.map((ls) => ({ userId: ls[0].userId, userName: ls[0].userName, lines: ls, totalCents: foodTotal(ls) }))
		.sort((a, b) => a.userName.localeCompare(b.userName));
}

export function foodTotal(lines: Line[]): number {
	return lines.reduce((sum, l) => sum + l.qty * l.unitCents, 0);
}

export type SummaryLine = {
	code: string;
	qty: number;
	note: string | null;
	englishName: string;
	thaiName: string;
	labelEn: string | null;
	labelNl: string | null;
};

const menuOrder = new Map(items.map((item, i) => [item.code, i]));

/**
 * The whole order as the restaurant needs it: one row per menu number (and per distinct note),
 * in menu order. Notes are compared case- and whitespace-insensitively.
 */
export function orderSummary(lines: Line[]): SummaryLine[] {
	const groups = new Map<string, SummaryLine>();
	for (const line of lines) {
		const note = line.note?.trim() || null;
		const key = `${line.itemCode}\u0000${note?.toLowerCase().replace(/\s+/g, ' ') ?? ''}`;
		const existing = groups.get(key);
		if (existing) {
			existing.qty += line.qty;
			continue;
		}
		const item = getItem(line.itemCode);
		groups.set(key, {
			code: line.itemCode,
			qty: line.qty,
			note,
			englishName: item?.englishName ?? `Item ${line.itemCode}`,
			thaiName: item?.thaiName ?? '',
			labelEn: item?.labelEn ?? null,
			labelNl: item?.labelNl ?? null
		});
	}
	return [...groups.values()].sort((a, b) => {
		const d = (menuOrder.get(a.code) ?? 1e9) - (menuOrder.get(b.code) ?? 1e9);
		if (d !== 0) return d;
		return (a.note ? 1 : 0) - (b.note ? 1 : 0);
	});
}

/** Plain-text version of the summary, for copying. */
export function summaryText(summary: SummaryLine[], totalCents: number): string {
	const rows = summary.map((s) => {
		const label = s.labelNl ? ` (${s.labelNl})` : '';
		const note = s.note ? `  [${s.note}]` : '';
		return `${s.qty}x  #${s.code}  ${s.thaiName}${label}${note}`;
	});
	return [...rows, '', `Total €${(totalCents / 100).toFixed(2)}`].join('\n');
}
