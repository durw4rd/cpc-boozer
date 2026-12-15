import QRCode from 'qrcode';
import { euro } from '@/lib/money';
import type { RoundState } from '@/lib/data';
import { epcPayload, formatIban } from '@/lib/payment';
import { foodTotal, orderSummary, summaryText, totalsByPerson } from '@/lib/totals';
import { restaurant } from '@/menu/pie-nong-thai';
import { CopyButton } from './client';
import { btn, DishLine, Section } from './ui';

export function grandTotal(state: RoundState): number {
	return foodTotal(state.lines);
}

/** The whole order grouped by menu number, for the caller: number first, Thai name and Dutch word under it. */
export function OrderSummary({ state }: { state: RoundState }) {
	const summary = orderSummary(state.lines);
	const total = grandTotal(state);
	if (summary.length === 0) return <p className="py-6 text-lg text-mute">Nobody has picked any food.</p>;
	return (
		<div>
			<a href={`tel:${restaurant.phoneTel}`} className={btn.secondary}>
				Call {restaurant.phoneDisplay}
			</a>
			<div className="mt-4">
				{summary.map((s) => (
					<DishLine key={`${s.code}-${s.note ?? ''}`} code={s.code} qty={s.qty} note={s.note} big />
				))}
			</div>
			<div className="mt-2 flex items-baseline justify-between border-t-2 border-ink pt-3">
				<span className="text-sm font-bold uppercase tracking-widest">Total</span>
				<span className="display text-4xl tabular-nums">{euro(total)}</span>
			</div>
			<CopyButton text={summaryText(summary, total)} className={`${btn.quiet} mt-3`} />
		</div>
	);
}

/** Who ordered what. */
export function People({ state, meId }: { state: RoundState; meId: string }) {
	const totals = totalsByPerson(state.lines);
	const ordered = new Set(totals.map((t) => t.userId));
	const inWithoutFood = state.in.filter((p) => !ordered.has(p.id));

	return (
		<div>
			{totals.length === 0 && <p className="py-6 text-lg text-mute">No food picked yet.</p>}
			{totals.map((p) => (
				<Section
					key={p.userId}
					label={p.userId === meId ? `${p.userName} (you)` : p.userName}
					right={<span className="display text-2xl tabular-nums">{euro(p.totalCents)}</span>}
				>
					{p.lines.map((l) => (
						<DishLine key={l.id} code={l.itemCode} qty={l.qty} unitCents={l.unitCents} note={l.note} />
					))}
				</Section>
			))}

			{inWithoutFood.length > 0 && (
				<Section label="In, but no food yet">
					<p className="py-2 font-semibold">{inWithoutFood.map((p) => p.name).join(', ')}</p>
				</Section>
			)}
			{state.status === 'open' && state.unanswered.length > 0 && (
				<Section label="Haven't answered">
					<p className="py-2 text-mute">{state.unanswered.map((p) => p.name).join(', ')}</p>
				</Section>
			)}

			{totals.length > 0 && (
				<div className="mt-8 flex items-baseline justify-between border-t-4 border-ink pt-3">
					<span className="text-sm font-bold uppercase tracking-widest">All together</span>
					<span className="display text-5xl tabular-nums">{euro(grandTotal(state))}</span>
				</div>
			)}
		</div>
	);
}

/** Bank transfer details for the restaurant, with a SEPA QR code that has the amount filled in. */
export function PayRestaurant({ totalCents }: { totalCents: number }) {
	const { name, iban } = restaurant.bank;
	const copy = 'h-12 shrink-0 border-2 border-ink px-4 font-bold active:bg-ink active:text-paper';
	return (
		<Section label={`Pay ${restaurant.name}`} right={<span className="display text-3xl tabular-nums">{euro(totalCents)}</span>}>
			<dl>
				<div className="flex items-center gap-3 border-b border-rule py-2">
					<div className="min-w-0 flex-1">
						<dt className="text-sm text-mute">IBAN</dt>
						<dd className="text-lg font-semibold tabular-nums">{formatIban(iban)}</dd>
					</div>
					<CopyButton text={iban} label="Copy" className={copy} />
				</div>
				<div className="flex items-center gap-3 py-2">
					<div className="min-w-0 flex-1">
						<dt className="text-sm text-mute">Name</dt>
						<dd className="text-lg font-semibold">{name}</dd>
					</div>
					<CopyButton text={name} label="Copy" className={copy} />
				</div>
			</dl>
			<details className="mt-2">
				<summary className="min-h-12 cursor-pointer py-3 font-semibold">QR code</summary>
				<QrCode text={epcPayload(totalCents)} label={`Bank transfer of ${euro(totalCents)} to ${name}`} />
			</details>
		</Section>
	);
}

function QrCode({ text, label }: { text: string; label: string }) {
	const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
	let d = '';
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x} ${y}h1v1h-1z`;
	const quiet = 4;
	return (
		<svg
			role="img"
			aria-label={label}
			viewBox={`${-quiet} ${-quiet} ${size + 2 * quiet} ${size + 2 * quiet}`}
			shapeRendering="crispEdges"
			className="mx-auto block w-full max-w-64 bg-white"
		>
			<path d={d} fill="#000" />
		</svg>
	);
}
