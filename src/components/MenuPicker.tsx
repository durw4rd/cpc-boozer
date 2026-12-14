'use client';

import Link from 'next/link';
import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { addLine, changeLineQty, setLineNote } from '@/app/actions';
import { euro } from '@/lib/money';
import { categories, getItem, itemTitle, matchesQuery, type MenuItem } from '@/menu/pie-nong-thai';
import { btn, DishLine } from './ui';

const SAVE_ERROR = 'That did not save. Check your connection and try again.';

export type MyLine = { id: string; itemCode: string; qty: number; unitCents: number; note: string | null };

type Change = { type: 'add'; code: string } | { type: 'qty'; id: string; delta: 1 | -1 };

function applyChange(lines: MyLine[], change: Change): MyLine[] {
	if (change.type === 'qty') {
		const line = lines.find((l) => l.id === change.id);
		if (!line) return lines;
		const min = getItem(line.itemCode)?.minQty ?? 1;
		const qty = Math.min(line.qty + change.delta, 20);
		return qty < min ? lines.filter((l) => l.id !== change.id) : lines.map((l) => (l === line ? { ...l, qty } : l));
	}
	const existing = lines.find((l) => l.itemCode === change.code && !l.note);
	if (existing) return lines.map((l) => (l === existing ? { ...l, qty: Math.min(l.qty + 1, 20) } : l));
	const item = getItem(change.code);
	if (!item) return lines;
	return [...lines, { id: `pending-${change.code}`, itemCode: item.code, qty: item.minQty ?? 1, unitCents: item.cents, note: null }];
}

export function MenuPicker({ roundId, lines }: { roundId: string; lines: MyLine[] }) {
	const [optimistic, change] = useOptimistic(lines, applyChange);
	const [, startTransition] = useTransition();
	const [query, setQuery] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [sheetOpen, setSheetOpen] = useState(false);

	const run = (c: Change, action: () => Promise<void>) => {
		setError(null);
		startTransition(async () => {
			change(c);
			try {
				await action();
			} catch {
				setError(SAVE_ERROR);
			}
		});
	};

	const qtyByCode = useMemo(() => {
		const m = new Map<string, number>();
		for (const l of optimistic) m.set(l.itemCode, (m.get(l.itemCode) ?? 0) + l.qty);
		return m;
	}, [optimistic]);

	const visible = useMemo(
		() =>
			categories
				.map((c) => ({
					...c,
					dishes: c.dishes
						.map((d) => ({
							...d,
							variants: d.variants.filter((v) => matchesQuery(getItem(v.code) as MenuItem, query))
						}))
						.filter((d) => d.variants.length > 0)
				}))
				.filter((c) => c.dishes.length > 0),
		[query]
	);

	const count = optimistic.reduce((s, l) => s + l.qty, 0);
	const total = optimistic.reduce((s, l) => s + l.qty * l.unitCents, 0);

	return (
		<>
			<div className="sticky top-0 z-10 -mx-5 bg-paper px-5 pb-2 pt-2">
				<input
					type="search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder="Search: number, ‘green curry’, ‘pad thai’…"
					aria-label="Search the menu"
					className="h-14 w-full border-2 border-ink bg-paper px-4 placeholder:text-mute"
				/>
				{!query && (
					<nav className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1" aria-label="Menu sections">
						{categories.map((c) => (
							<a key={c.id} href={`#cat-${c.id}`} className="shrink-0 border-2 border-ink px-3 py-2 text-sm font-bold uppercase tracking-wide">
								{c.name}
							</a>
						))}
					</nav>
				)}
			</div>

			{error && <p className="my-3 border-2 border-chilli p-3 font-semibold text-chilli-dark">{error}</p>}

			{visible.length === 0 && <p className="py-8 text-lg text-mute">Nothing matches “{query}”.</p>}

			{visible.map((c) => (
				<section key={c.id} id={`cat-${c.id}`} className="scroll-mt-36 pt-6">
					<h2 className="display text-4xl">{c.name}</h2>
					{c.note && <p className="text-sm font-semibold uppercase tracking-wide text-mute">{c.note}</p>}
					<div className="mt-2">
						{c.dishes.map((d) => (
							<article key={d.id} className="border-t-2 border-ink py-4">
								<h3 className="text-xl font-bold leading-tight">{d.englishName}</h3>
								<p className="text-sm text-mute">
									<span className="font-semibold text-ink">{d.thaiName}</span> · {d.descEn}
								</p>
								<div className="mt-3 grid grid-cols-2 gap-2">
									{d.variants.map((v) => {
										const have = qtyByCode.get(v.code) ?? 0;
										return (
											<button
												key={v.code}
												type="button"
												onClick={() => run({ type: 'add', code: v.code }, () => addLine(roundId, v.code))}
												aria-label={`Add ${v.code} ${d.englishName}${v.labelEn ? `, ${v.labelEn}` : ''}, ${euro(v.cents)}`}
												className={`flex min-h-16 items-center gap-2 border-2 px-3 py-2 text-left transition active:translate-y-px ${
													have ? 'border-ink bg-ink text-paper' : 'border-ink'
												}`}
											>
												<span className="display text-2xl tabular-nums">{v.code}</span>
												<span className="min-w-0 flex-1 leading-tight">
													<span className="block font-semibold capitalize">{v.labelEn ?? 'Add'}</span>
													<span className={`block text-sm tabular-nums ${have ? 'text-paper/70' : 'text-mute'}`}>
														{euro(v.cents)}
														{v.minQty ? ` each, min ${v.minQty}` : ''}
													</span>
												</span>
												{have > 0 && <span className="display text-2xl text-chilli">{have}×</span>}
											</button>
										);
									})}
								</div>
							</article>
						))}
					</div>
				</section>
			))}

			<div className="fixed inset-x-0 bottom-0 z-20">
				<div className="mx-auto max-w-[480px]">
					{sheetOpen && optimistic.length > 0 && (
						<section
							id="your-food"
							aria-label="Your food"
							className="max-h-[60dvh] overflow-y-auto border-x-2 border-t-2 border-ink bg-paper px-5 pb-3 pt-2 shadow-[0_-12px_30px_rgba(0,0,0,0.12)]"
						>
							<h2 className="border-b-2 border-ink pb-1 text-sm font-bold uppercase tracking-widest">Your food</h2>
								{optimistic.map((l) => {
									const item = getItem(l.itemCode);
									const min = item?.minQty ?? 1;
									const pending = l.id.startsWith('pending-');
									return (
										<div key={l.id} className="border-b border-rule pb-3">
											<DishLine code={l.itemCode} unitCents={l.unitCents} />
											<div className="flex items-center gap-3">
												<div className="flex items-center border-2 border-ink">
													<button
														type="button"
														aria-label={`One less ${item ? itemTitle(item) : l.itemCode}`}
														disabled={pending}
														onClick={() => run({ type: 'qty', id: l.id, delta: -1 }, () => changeLineQty(l.id, -1))}
														className="h-12 w-12 display text-3xl"
													>
														{l.qty - 1 < min ? '×' : '−'}
													</button>
													<span className="w-10 text-center display text-2xl tabular-nums" aria-live="polite">
														{l.qty}
													</span>
													<button
														type="button"
														aria-label={`One more ${item ? itemTitle(item) : l.itemCode}`}
														disabled={pending || l.qty >= 20}
														onClick={() => run({ type: 'qty', id: l.id, delta: 1 }, () => changeLineQty(l.id, 1))}
														className="h-12 w-12 display text-3xl"
													>
														+
													</button>
												</div>
												<input
													type="text"
													defaultValue={l.note ?? ''}
													placeholder="Note, e.g. extra spicy"
													maxLength={120}
													disabled={pending}
													aria-label="Note for the kitchen"
													onBlur={(e) => {
														const v = e.currentTarget.value.trim();
														if (v === (l.note ?? '')) return;
														setError(null);
														startTransition(async () => {
															try {
																await setLineNote(l.id, v);
															} catch {
																setError(SAVE_ERROR);
															}
														});
													}}
													className="h-12 min-w-0 flex-1 border-b-2 border-ink bg-transparent px-1 placeholder:text-mute"
												/>
											</div>
											<div className="mt-1 text-right text-sm tabular-nums text-mute">{euro(l.qty * l.unitCents)}</div>
										</div>
									);
								})}
						</section>
					)}
					<div className="pb-safe border-t-2 border-ink bg-paper px-5 pt-3">
						{count === 0 ? (
							// The home-screen app has no browser back button, so always offer a way out.
							<div className="flex gap-2">
								<p className="flex h-16 flex-1 items-center text-lg font-semibold text-mute">Tap a number to add it</p>
								<Link href="/" className={`${btn.secondary} h-16! w-auto! px-6`}>
									Back
								</Link>
							</div>
						) : (
							<div className="flex gap-2">
								<button
									type="button"
									aria-expanded={sheetOpen}
									aria-controls="your-food"
									onClick={() => setSheetOpen((o) => !o)}
									className="flex h-16 flex-1 flex-col items-start justify-center border-2 border-ink px-3 text-left"
								>
									<span className="display text-2xl leading-none">
										{count} {count === 1 ? 'item' : 'items'} · {euro(total)}
									</span>
									<span className="text-sm font-semibold underline underline-offset-2">
										{sheetOpen ? 'Hide' : 'Change, add notes'}
									</span>
								</button>
								<Link href="/" className={`${btn.primary} w-auto! px-6`}>
									Done →
								</Link>
							</div>
						)}
					</div>
				</div>
			</div>
		</>
	);
}
