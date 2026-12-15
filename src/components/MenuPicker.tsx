'use client';

import Link from 'next/link';
import { useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from 'react';
import { addLine, changeLineQty, setFavourite, setLineNote } from '@/app/actions';
import { euro } from '@/lib/money';
import {
	categories,
	getItem,
	items,
	itemTitle,
	matchesQuery,
	proteinOf,
	type Dish,
	type MenuItem,
	type Protein
} from '@/menu/pie-nong-thai';
import { btn, DishLine, ProteinGlyph, ProteinIcon, Times } from './ui';

const SAVE_ERROR = 'That did not save. Check your connection and try again.';

export type MyLine = {
	id: string;
	itemCode: string;
	qty: number;
	unitCents: number;
	note: string | null;
};

type Change =
	{ type: 'add'; code: string } | { type: 'qty'; id: string; delta: 1 | -1 } | { type: 'note'; id: string; note: string };

function applyChange(lines: MyLine[], change: Change): MyLine[] {
	if (change.type === 'note') return lines.map((l) => (l.id === change.id ? { ...l, note: change.note || null } : l));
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
	return [
		...lines,
		{
			id: `pending-${change.code}`,
			itemCode: item.code,
			qty: item.minQty ?? 1,
			unitCents: item.cents,
			note: null
		}
	];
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
	// Dishes start folded so the menu scans fast, except ones you already picked from (so your notes
	// are in view). A search unfolds everything it finds.
	const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(
		() => new Set(lines.flatMap((l) => getItem(l.itemCode)?.dishId ?? []))
	);
	const toggleDish = (id: string) =>
		setUnfolded((prev) => {
			const next = new Set(prev);
			if (!next.delete(id)) next.add(id);
			return next;
		});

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
							single: d.variants.length === 1,
							variants: d.variants.filter((v) => matchesQuery(getItem(v.code) as MenuItem, query))
						}))
						.filter((d) => d.variants.length > 0)
				}))
				.filter((c) => c.dishes.length > 0),
		[query]
	);

	const count = optimistic.reduce((s, l) => s + l.qty, 0);
	const total = optimistic.reduce((s, l) => s + l.qty * l.unitCents, 0);

	const saveNote = (id: string, note: string) => run({ type: 'note', id, note }, () => setLineNote(id, note));

	const row = (item: MenuItem, title: string | null, flat?: { lead: ReactNode; desc: string }) => {
		const reduce = lineToReduce(optimistic, item.code);
		return (
			<VariantRow
				key={item.code}
				item={item}
				title={title}
				flat={flat}
				lines={optimistic.filter((l) => l.itemCode === item.code)}
				onNote={saveNote}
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

	const dish = (d: Dish & { single: boolean }) => {
		const variants = d.variants.map((v) => getItem(v.code) as MenuItem);
		if (d.single) {
			const protein = proteinOf(variants[0]);
			return (
				<article key={d.id} className="border-t-2 border-ink">
					{row(variants[0], d.englishName, {
						lead: protein && <ProteinGlyph protein={protein} className="text-xl" />,
						desc: d.descEn
					})}
				</article>
			);
		}
		const open = query !== '' || unfolded.has(d.id);
		const have = variants.reduce((s, v) => s + (qtyByCode.get(v.code) ?? 0), 0);
		const proteins = [...new Set(variants.map(proteinOf).filter((p): p is Protein => p !== null))];
		return (
			<article key={d.id} className="border-t-2 border-ink">
				<button
					type="button"
					aria-expanded={open}
					aria-controls={`dish-${d.id}`}
					onClick={() => toggleDish(d.id)}
					className="flex min-h-15 w-full items-center gap-3 py-3 pl-1 text-left active:opacity-70"
				>
					<span
						aria-hidden
						className={`grid w-14 shrink-0 gap-1 ${proteins.length > 4 ? 'grid-cols-3 text-sm' : 'grid-cols-2 text-lg'}`}
					>
						{proteins.map((p) => (
							<ProteinGlyph key={p} protein={p} />
						))}
					</span>
					<span className="min-w-0 flex-1 leading-tight">
						<span className="block font-semibold">{d.englishName}</span>
						<span className="mt-0.5 line-clamp-2 text-sm text-mute">{d.descEn}</span>
					</span>
					{have > 0 && (
						<span className="display shrink-0 text-2xl text-chilli">
							{have}
							<Times />
						</span>
					)}
					<span aria-hidden className="w-10 shrink-0 text-center text-3xl font-bold leading-none">
						{open ? '−' : '+'}
					</span>
				</button>
				{open && (
					<div id={`dish-${d.id}`} className="pb-4">
						{d.thaiName !== d.englishName && <p className="mb-2 text-sm font-semibold text-mute">{d.thaiName}</p>}
						<div className="divide-y divide-rule border-2 border-ink">
							{variants.map((v) => row(v, v.labelEn && v.labelEn[0].toUpperCase() + v.labelEn.slice(1)))}
						</div>
					</div>
				)}
			</article>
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
							<a
								href="#favourites"
								className="shrink-0 border-2 border-ink bg-ink px-3 py-2 text-sm font-bold uppercase tracking-wide text-paper"
							>
								<span className="text-chilli">★</span> Favourites
							</a>
						)}
						{categories.map((c) => (
							<a
								key={c.id}
								href={`#cat-${c.id}`}
								className="shrink-0 border-2 border-ink px-3 py-2 text-sm font-bold uppercase tracking-wide"
							>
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
					<div className="mt-3 divide-y divide-rule border-2 border-ink">
						{favItems.map((item) => row(item, itemTitle(item)))}
					</div>
				</section>
			)}

			{visible.length === 0 && <p className="py-8 text-lg text-mute">Nothing matches “{query}”.</p>}

			{visible.map((c) => (
				<section key={c.id} id={`cat-${c.id}`} className="scroll-mt-36 pt-6">
					<h2 className="display text-4xl">{c.name}</h2>
					{c.note && <p className="text-sm font-semibold uppercase tracking-wide text-mute">{c.note}</p>}
					<div className="mt-2 border-b-2 border-ink">{c.dishes.map(dish)}</div>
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
											<div className="min-w-0 flex-1">
												<NoteField line={l} onSave={saveNote} />
											</div>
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
										{sheetOpen ? 'Hide' : 'Show'}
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

/**
 * One menu number: tap the row to add one, − to take one off, ☆ to keep it at the top.
 * Once picked, a note for the kitchen sits right under it.
 */
function VariantRow({
	item,
	title,
	flat,
	lines,
	onNote,
	have,
	fav,
	onAdd,
	reduce,
	onFav
}: {
	item: MenuItem;
	title: string | null;
	/** A whole one-version dish in the list (not a version in a box): icon instead of number, no fill when picked. */
	flat?: { lead: ReactNode; desc: string };
	lines: MyLine[];
	onNote: (lineId: string, note: string) => void;
	have: number;
	fav: boolean;
	onAdd: () => void;
	reduce: { label: '×' | '−'; pending: boolean; onClick: () => void } | undefined;
	onFav: (on: boolean) => void;
}) {
	const name = itemTitle(item);
	const filled = have > 0 && !flat;
	const price = (
		<span className="tabular-nums">
			{euro(item.cents)}
			{item.minQty ? ` each, min ${item.minQty}` : ''}
		</span>
	);
	return (
		<div className={filled ? 'bg-ink text-paper' : ''}>
			<div className="flex items-stretch">
				<button
					type="button"
					onClick={onAdd}
					aria-label={`Add ${item.code} ${name}, ${euro(item.cents)}`}
					className={`flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2 pr-1 text-left active:opacity-70 ${flat ? 'pl-1' : 'pl-3'}`}
				>
					{flat ? (
						<span aria-hidden className="w-14 shrink-0">
							{flat.lead}
						</span>
					) : (
						<span className="display w-12 shrink-0 text-2xl tabular-nums">{item.code}</span>
					)}
					<span className="min-w-0 flex-1 leading-tight">
						{title ? (
							<>
								<span className="block font-semibold">
									{!flat && <ProteinIcon code={item.code} className="mr-1.5" />}
									{title}
								</span>
								{flat && <span className="mt-0.5 line-clamp-2 text-sm text-mute">{flat.desc}</span>}
								<span className={`block text-sm ${filled ? 'text-paper/70' : flat ? 'font-semibold' : 'text-mute'}`}>
									{price}
								</span>
							</>
						) : (
							<span className="block font-semibold">{price}</span>
						)}
					</span>
					{have > 0 && (
						<span className="display shrink-0 text-2xl text-chilli">
							{have}
							<Times />
						</span>
					)}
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
					className={`w-12 shrink-0 text-2xl leading-none ${fav ? 'text-chilli' : filled ? 'text-paper/50' : 'text-rule'}`}
				>
					{fav ? '★' : '☆'}
				</button>
			</div>
			{lines.length > 0 && (
				<div className="pb-2 pl-[4.5rem] pr-3">
					{lines.map((l) => (
						<NoteField key={l.id} line={l} qty={lines.length > 1 ? l.qty : undefined} onSave={onNote} />
					))}
				</div>
			)}
		</div>
	);
}

/**
 * A note for the kitchen on one line of your food. Closed it is a link ("+ Note", or the note
 * itself); open it is a field with Save. Save, the keyboard's Done/Enter, or tapping away all save
 * and close the keyboard. Escape cancels.
 */
function NoteField({ line, qty, onSave }: { line: MyLine; qty?: number; onSave: (lineId: string, note: string) => void }) {
	const [editing, setEditing] = useState(false);
	const [value, setValue] = useState('');
	const done = useRef(false);
	const pending = line.id.startsWith('pending-');
	const label = `Note for ${line.itemCode}`;

	const open = () => {
		done.current = false;
		setValue(line.note ?? '');
		setEditing(true);
	};
	const close = (save: boolean) => {
		if (done.current) return;
		done.current = true;
		const v = value.trim();
		if (save && v !== (line.note ?? '')) onSave(line.id, v);
		setEditing(false);
	};

	if (!editing) {
		return (
			<button
				type="button"
				onClick={open}
				disabled={pending}
				aria-label={line.note ? `Edit ${label.toLowerCase()}: ${line.note}` : `Add a ${label.toLowerCase()}`}
				className="flex min-h-11 max-w-full items-center gap-2 text-left text-base disabled:opacity-40"
			>
				{qty !== undefined && (
					<span className="shrink-0 font-semibold">
						{qty}
						<Times />
					</span>
				)}
				{line.note ? (
					<>
						<span className="min-w-0 font-semibold text-chilli">“{line.note}”</span>
						<span className="shrink-0 underline decoration-2 underline-offset-4">Edit</span>
					</>
				) : (
					<span className="font-semibold underline decoration-2 underline-offset-4">+ Note</span>
				)}
			</button>
		);
	}

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				close(true);
			}}
			className="flex gap-2 py-1"
		>
			<input
				autoFocus
				type="text"
				value={value}
				onChange={(e) => setValue(e.target.value)}
				onBlur={() => close(true)}
				onKeyDown={(e) => {
					if (e.key === 'Escape') close(false);
				}}
				maxLength={120}
				enterKeyHint="done"
				placeholder="Note"
				aria-label={label}
				className="h-12 min-w-0 flex-1 border-2 border-ink bg-paper px-3 text-ink placeholder:text-mute"
			/>
			<button
				type="submit"
				// Keep focus in the field until the click lands, so blur doesn't beat it.
				onPointerDown={(e) => e.preventDefault()}
				className="h-12 shrink-0 bg-chilli px-4 font-bold text-paper active:bg-chilli-dark"
			>
				Save
			</button>
		</form>
	);
}
