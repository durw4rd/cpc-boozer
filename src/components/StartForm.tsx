'use client';

import { useActionState } from 'react';
import { startRound, type FormState } from '@/app/actions';
import { Submit } from './client';
import { ActionBar, btn } from './ui';

export function StartForm({ defaultCutoff, pinned = true }: { defaultCutoff: string; pinned?: boolean }) {
	const [state, action] = useActionState<FormState, FormData>(startRound, null);
	// React resets the form after each submit; put back what was sent so an error doesn't lose it.
	const cutoff = state?.values?.cutoff || defaultCutoff;
	// Re-key only on a returned state, not on the default: the page refreshes itself every 10 s and
	// a new default (a quarter later) must not wipe a time someone is typing.
	const formKey = state?.values ? state.values.cutoff : 'initial';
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
			</label>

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
