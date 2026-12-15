'use client';

import { useActionState } from 'react';
import { joinAs } from '@/app/(auth)/actions';
import type { FormState } from '@/app/actions';
import { Submit } from './client';
import { btn } from './ui';

export function JoinForm({ label }: { label: string }) {
	const [state, action] = useActionState<FormState, FormData>(joinAs, null);
	return (
		<form action={action} key={state?.values?.name ?? ''}>
			<label className="block">
				<span className="text-sm font-bold uppercase tracking-widest">{label}</span>
				<div className="mt-2 flex gap-2">
					<input
						name="name"
						required
						maxLength={30}
						defaultValue={state?.values?.name}
						autoComplete="nickname"
						autoCapitalize="words"
						placeholder="Your name"
						className="h-14 min-w-0 flex-1 border-2 border-ink bg-paper px-4 text-lg placeholder:text-mute"
					/>
					<Submit className={`${btn.secondary} w-auto!`}>Go</Submit>
				</div>
			</label>
			{state?.error && (
				<p role="alert" className="mt-3 border-2 border-chilli p-3 font-semibold text-chilli-dark">
					{state.error}
				</p>
			)}
		</form>
	);
}
