'use client';

import { useActionState } from 'react';
import { startRound, type FormState } from '@/app/actions';
import { Submit } from './client';
import { ActionBar, btn } from './ui';

export function StartForm({ defaultCutoff, deliveryFee, pinned = true }: { defaultCutoff: string; deliveryFee: string; pinned?: boolean }) {
	const [state, action] = useActionState<FormState, FormData>(startRound, null);
	// React resets the form after each submit; put back what was sent so an error doesn't lose it.
	const cutoff = state?.values?.cutoff || defaultCutoff;
	const fulfilment = state?.values?.fulfilment || 'delivery';
	// Re-key only on a returned state, not on the default: the page refreshes itself every 10 s and
	// a new default (a quarter later) must not wipe a time someone is typing.
	const formKey = state?.values ? `${state.values.cutoff}-${state.values.fulfilment}` : 'initial';
	return (
		<form action={action} key={formKey} className="flex flex-col gap-6">
			<label className="block">
				<span className="text-sm font-bold uppercase tracking-widest">Orders close at</span>
				<input
					type="time"
					name="cutoff"
					required
					defaultValue={cutoff}
					step={300}
					className="mt-2 block h-20 w-full border-2 border-ink bg-paper px-4 display text-5xl"
				/>
				<span className="mt-1 block text-sm text-mute">After this nobody can change their food.</span>
			</label>

			<fieldset>
				<legend className="text-sm font-bold uppercase tracking-widest">How</legend>
				<div className="mt-2 grid grid-cols-2 gap-2">
					{[
						{ value: 'delivery', label: 'Delivery', hint: `${deliveryFee}, split` },
						{ value: 'pickup', label: 'Pick-up', hint: 'Nassaukade 50A' }
					].map((o) => (
						<label key={o.value} className="cursor-pointer">
							<input type="radio" name="fulfilment" value={o.value} defaultChecked={o.value === fulfilment} className="peer sr-only" />
							<span className="flex min-h-16 flex-col justify-center border-2 border-ink px-3 py-2 peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-3 peer-focus-visible:outline-chilli">
								<span className="display text-2xl">{o.label}</span>
								<span className="text-sm opacity-70">{o.hint}</span>
							</span>
						</label>
					))}
				</div>
			</fieldset>

			{state?.error && (
				<p role="alert" className="border-2 border-chilli p-3 font-semibold text-chilli-dark">
					{state.error}
				</p>
			)}

			{pinned ? (
				<ActionBar>
					<Submit className={btn.primary} pendingText="Starting…">
						Start the order
					</Submit>
				</ActionBar>
			) : (
				<Submit className={btn.secondary} pendingText="Starting…">
					Start a new order
				</Submit>
			)}
		</form>
	);
}
