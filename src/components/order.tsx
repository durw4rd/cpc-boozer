import { euro } from '@/lib/money';
import type { RoundState } from '@/lib/data';
import { foodTotal, phoneScript, phoneScriptText, totalsByPerson } from '@/lib/totals';
import { restaurant } from '@/menu/pie-nong-thai';
import { CopyButton } from './client';
import { btn, DishLine, Section } from './ui';

export function grandTotal(state: RoundState): number {
	const food = foodTotal(state.lines);
	return food + (food > 0 ? state.deliveryFeeCents : 0);
}

/** Why someone can't dial yet. Null for the claimed caller of a closed order: they can. */
function dialBlocker(state: RoundState, meId: string): string | null {
	if (state.status === 'called') return 'Already ordered.';
	if (state.status === 'open') return 'Close the order and claim the call on the home screen before phoning, so nobody changes their food mid-call.';
	if (!state.caller) return 'Claim the call on the home screen before phoning.';
	if (state.caller.id !== meId) return `${state.caller.name} is calling.`;
	return null;
}

/** What the caller reads out: number first, Thai name and Dutch word under it. Only the caller gets the call button. */
export function PhoneScript({ state, meId }: { state: RoundState; meId: string }) {
	const script = phoneScript(state.lines);
	const total = grandTotal(state);
	if (script.length === 0) return <p className="py-6 text-lg text-mute">Nobody has picked any food.</p>;
	const blocker = dialBlocker(state, meId);
	return (
		<div>
			{blocker ? (
				<p className="mt-2 border-2 border-ink p-3 font-semibold">{blocker}</p>
			) : (
				<a href={`tel:${restaurant.phoneTel}`} className={`${btn.secondary} mt-2`}>
					Call {restaurant.phoneDisplay}
				</a>
			)}
			<p className="mt-2 text-sm text-mute">
				{restaurant.name}, {restaurant.address}. Say {state.round.fulfilment === 'delivery' ? 'delivery' : 'pick-up'}.
			</p>
			<div className="mt-4">
				{script.map((s) => (
					<DishLine key={`${s.code}-${s.note ?? ''}`} code={s.code} qty={s.qty} note={s.note} big />
				))}
			</div>
			<div className="mt-2 flex items-baseline justify-between border-t-2 border-ink pt-3">
				<span className="text-sm font-bold uppercase tracking-widest">
					Total{state.deliveryFeeCents > 0 ? ' incl. delivery' : ''}
				</span>
				<span className="display text-4xl tabular-nums">{euro(total)}</span>
			</div>
			<CopyButton text={phoneScriptText(script, total, state.round.fulfilment)} className={`${btn.quiet} mt-3`} />
		</div>
	);
}

/** Who ordered what, and what each person owes. */
export function People({ state, meId }: { state: RoundState; meId: string }) {
	const totals = totalsByPerson(state.lines, state.deliveryFeeCents);
	const ordered = new Set(totals.map((t) => t.userId));
	const inWithoutFood = state.in.filter((p) => !ordered.has(p.id));
	const payTo = state.caller;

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
					{p.deliveryCents > 0 && (
						<p className="text-right text-sm text-mute">
							Food {euro(p.subtotalCents)} + delivery share {euro(p.deliveryCents)}
						</p>
					)}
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
			{payTo && totals.length > 0 && (
				<p className="mt-2 text-mute">
					{payTo.id === meId ? 'You pay the restaurant. Everyone pays you back their total.' : `${payTo.name} pays the restaurant. Pay them back your total.`}
				</p>
			)}
		</div>
	);
}
