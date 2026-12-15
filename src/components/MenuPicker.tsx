'use client';

import Link from 'next/link';
import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { addLine, changeLineQty, setFavourite, setLineNote } from '@/app/actions';
import { euro } from '@/lib/money';
import { categories, getItem, items, itemTitle, matchesQuery, type MenuItem } from '@/menu/pie-nong-thai';
import { btn, DishLine, ProteinDot } from './ui';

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

type FavChange = { code: string; on: boolean };

function applyFav(codes: string[], c: FavChange): string[] {
	return c.on ? [...codes.filter((x) => x !== c.code), c.code] : codes.filter((x) => x !== c.code);
}

/** The line a "one less" on the menu takes from: a note-less one if there is one, else the newest. */
function lineToReduce(lines: MyLine[], code: string): MyLine | undefined {
	const mine = lines.filter((l) => l.itemCode === code);
	return mine.find((l) => !l.note) ?? mine.at(-1);
}

function stepButtonLabel(line: MyLine): '×' | '−' {
	return line.qty - 1 < (getItem(line.itemCode)?.minQty ?? 1) ? '×' : '−';
}

export function MenuPicker({ roundId, lines, favourites }: { roundId: string; lines: MyLine[]; favourites: string[] }) {
	const [optimistic, change] = useOptimistic(lines, applyChange);
	const [favs, changeFav] = useOptimistic(favourites, applyFav);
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

	const toggleFav = (code: string, on: boolean) => {
		setError(null);
		startTransition(async () => {
			changeFav({ code, on });
			try {
				await setFavourite(code, on);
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

	const favSet = useMemo(() => new Set(favs), [favs]);
	// Menu order, so the list doesn't reshuffle as you star things.
	const favItems = useMemo(() => items.filter((i) => favSet.has(i.code)), [favSet]);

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

	const row = (item: MenuItem, withDishName: boolean) => {
		const reduce = lineToReduce(optimistic, item.code);
		return (
			<VariantRow
				key={item.code}
				item={item}
				title={withDishName ? itemTitle(item) : item.labelEn && item.labelEn[0].toUpperCase() + item.labelEn.slice(1)}
				have={qtyByCode.get(item.code) ?? 0}
				fav={favSet.has(item.code)}
				onAdd={() => run({ type: 'add', code: item.code }, () => addLine(roundId, item.code))}
				reduce={
					reduce && {
						label: stepButtonLabel(reduce),
						pending: reduce.id.startsWith('pending-'),
						onClick: () => run({ type: 'qty', id: reduce.id, delta: -1 }, () => changeLineQty(reduce.id, -1))
					}
				}
				onFav={(on) => toggleFav(item.code, on)}
			/>
		);
	};

	return (
		<>
			<div className="sticky top-0 z-10 -mx-5 bg-paper px-5 pb-2 pt-2">
				<input
					type="search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder="Number or dish"
					aria-label="Search the menu"
					className="h-14 w-full border-2 border-ink bg-paper px-4 placeholder:text-mute"
				/>
				{!query && (
					<nav className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1" aria-label="Menu sections">
						{favItems.length > 0 && (
							<a href="#favourites" className="shrink-0 border-2 border-ink bg-ink px-3 py-2 text-sm font-bold uppercase tracking-wide text-paper">
								<span className="text-chilli">★</span> Favourites
							</a>
						)}
						{categories.map((c) => (
							<a key={c.id} href={`#cat-${c.id}`} className="shrink-0 border-2 border-ink px-3 py-2 text-sm font-bold uppercase tracking-wide">
								{c.name}
							</a>
						))}
					</nav>
				)}
			</div>

			{error && <p className="my-3 border-2 border-chilli p-3 font-semibold text-chilli-dark">{error}</p>}

			{!query && favItems.length > 0 && (
				<section id="favourites" className="scroll-mt-36 pt-6">
					<h2 className="display text-4xl">
						<span className="text-chilli">★</span> Favourites
					</h2>
					<div className="mt-3 divide-y divide-rule border-2 border-ink">{favItems.map((item) => row(item, true))}</div>
				</section>
			)}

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
								<div className="mt-3 divide-y divide-rule border-2 border-ink">
									{d.variants.map((v) => row(getItem(v.code) as MenuItem, false))}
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
													className="h-14 w-14 text-3xl font-bold leading-none"
												>
													{stepButtonLabel(l)}
												</button>
												<span className="w-10 text-center display text-2xl tabular-nums" aria-live="polite">
													{l.qty}
												</span>
												<button
													type="button"
													aria-label={`One more ${item ? itemTitle(item) : l.itemCode}`}
													disabled={pending || l.qty >= 20}
													onClick={() => run({ type: 'qty', id: l.id, delta: 1 }, () => changeLineQty(l.id, 1))}
													className="h-14 w-14 text-3xl font-bold leading-none"
												>
													+
												</button>
											</div>
											<input
												type="text"
												defaultValue={l.note ?? ''}
												placeholder="Note"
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
												className="h-14 min-w-0 flex-1 border-b-2 border-ink bg-transparent px-1 placeholder:text-mute"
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
								<p className="flex h-16 flex-1 items-center display text-2xl text-rule">Nothing yet</p>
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
									className="flex h-16 min-w-0 flex-1 items-center justify-between gap-2 border-2 border-ink px-3 text-left active:bg-ink active:text-paper"
								>
									<span className="min-w-0 leading-none">
										<span className="block display text-2xl tabular-nums">{euro(total)}</span>
										<span className="mt-1 block text-sm font-semibold">
											{count} {count === 1 ? 'item' : 'items'}
										</span>
									</span>
									<span className="shrink-0 py-3 text-lg font-bold underline decoration-2 underline-offset-4">
										{sheetOpen ? 'Hide' : 'Notes'}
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

/** One menu number: tap the row to add one, − to take one off, ☆ to keep it at the top. */
function VariantRow({
	item,
	title,
	have,
	fav,
	onAdd,
	reduce,
	onFav
}: {
	item: MenuItem;
	title: string | null;
	have: number;
	fav: boolean;
	onAdd: () => void;
	reduce: { label: '×' | '−'; pending: boolean; onClick: () => void } | undefined;
	onFav: (on: boolean) => void;
}) {
	const name = itemTitle(item);
	const price = (
		<>
			{euro(item.cents)}
			{item.minQty ? ` each, min ${item.minQty}` : ''}
		</>
	);
	return (
		<div className={`flex items-stretch ${have ? 'bg-ink text-paper' : ''}`}>
			<button
				type="button"
				onClick={onAdd}
				aria-label={`Add ${item.code} ${name}, ${euro(item.cents)}`}
				className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2 pl-3 pr-1 text-left active:opacity-70"
			>
				<span className="display w-12 shrink-0 text-2xl tabular-nums">{item.code}</span>
				<span className="min-w-0 flex-1 leading-tight">
					{title ? (
						<>
							<span className="block font-semibold">
								<ProteinDot code={item.code} className="mr-1.5" />
								{title}
							</span>
							<span className={`block text-sm tabular-nums ${have ? 'text-paper/70' : 'text-mute'}`}>{price}</span>
						</>
					) : (
						<span className="block font-semibold tabular-nums">{price}</span>
					)}
				</span>
				{have > 0 && <span className="display shrink-0 text-2xl text-chilli">{have}×</span>}
			</button>
			{reduce && (
				<button
					type="button"
					onClick={reduce.onClick}
					disabled={reduce.pending}
					aria-label={`One less ${item.code} ${name}`}
					className="w-14 shrink-0 border-l border-current/20 text-3xl font-bold leading-none active:opacity-70 disabled:opacity-40"
				>
					{reduce.label}
				</button>
			)}
			<button
				type="button"
				onClick={() => onFav(!fav)}
				aria-pressed={fav}
				aria-label={`Favourite ${item.code} ${name}`}
				className={`w-12 shrink-0 text-2xl leading-none ${fav ? 'text-chilli' : have ? 'text-paper/50' : 'text-rule'}`}
			>
				{fav ? '★' : '☆'}
			</button>
		</div>
	);
}
