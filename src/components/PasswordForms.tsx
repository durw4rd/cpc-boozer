'use client';

import { useActionState, useState } from 'react';
import { changePassword, createResetLink, resetPassword, type ChangeState, type ResetLinkState } from '@/app/(auth)/actions';
import type { FormState } from '@/app/actions';
import { CopyButton, Submit } from './client';
import { btn } from './ui';

const input = 'mt-2 block h-14 w-full border-2 border-ink bg-paper px-4 text-lg';
const label = 'text-sm font-bold uppercase tracking-widest';

function ErrorBox({ children }: { children: React.ReactNode }) {
	return (
		<p role="alert" className="border-2 border-chilli p-3 font-semibold text-chilli-dark">
			{children}
		</p>
	);
}

/** On /reset/[token]: pick a new password. */
export function ResetForm({ token, name }: { token: string; name: string }) {
	const [state, action] = useActionState<FormState, FormData>(resetPassword, null);
	return (
		<form action={action} className="flex flex-col gap-5">
			<input type="hidden" name="token" value={token} />
			{/* Lets password managers file the new password under the right name. */}
			<input type="text" name="name" value={name} autoComplete="username" readOnly hidden />
			<label className="block">
				<span className={label}>New password</span>
				<input name="password" type="password" required minLength={6} autoComplete="new-password" className={input} />
			</label>
			{state?.error && <ErrorBox>{state.error}</ErrorBox>}
			<Submit className={btn.primary}>Save and sign in</Submit>
		</form>
	);
}

export function ChangePasswordForm() {
	const [state, action] = useActionState<ChangeState, FormData>(changePassword, null);
	return (
		<form action={action} key={state?.ok ? 'done' : 'form'} className="flex flex-col gap-4">
			<label className="block">
				<span className={label}>Current</span>
				<input name="current" type="password" required autoComplete="current-password" className={input} />
			</label>
			<label className="block">
				<span className={label}>New</span>
				<input name="password" type="password" required minLength={6} autoComplete="new-password" className={input} />
			</label>
			{state?.error && <ErrorBox>{state.error}</ErrorBox>}
			{state?.ok && <p className="font-semibold">Saved.</p>}
			<Submit className={btn.secondary}>Change password</Submit>
		</form>
	);
}

/** Make a one-time reset link for someone else and hand it over. */
export function ResetLinkForm({ people }: { people: { id: string; name: string }[] }) {
	const [state, action] = useActionState<ResetLinkState, FormData>(createResetLink, null);
	const [origin] = useState(() => (typeof window === 'undefined' ? '' : window.location.origin));
	const url = state?.token ? `${origin}/reset/${state.token}` : null;
	const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
	return (
		<div className="flex flex-col gap-4">
			<form action={action} className="flex flex-col gap-4">
				<label className="block">
					<span className={label}>Who forgot?</span>
					<select name="userId" required defaultValue="" className={`${input} appearance-none`}>
						<option value="" disabled>
							Pick a name
						</option>
						{people.map((p) => (
							<option key={p.id} value={p.id}>
								{p.name}
							</option>
						))}
					</select>
				</label>
				{state?.error && <ErrorBox>{state.error}</ErrorBox>}
				<Submit className={btn.secondary}>Make a reset link</Submit>
			</form>
			{url && (
				<div className="border-2 border-ink p-3">
					<p className="font-semibold">For {state?.name}, works once, for 24 hours:</p>
					<p className="mt-1 break-all text-sm text-mute">{url}</p>
					<div className="mt-3 flex gap-2">
						<CopyButton text={url} label="Copy link" className="h-12 flex-1 border-2 border-ink px-4 font-bold active:bg-ink active:text-paper" />
						{canShare && (
							<button
								type="button"
								onClick={() => navigator.share({ title: 'Pie-Nong-Thai password reset', url }).catch(() => {})}
								className="h-12 flex-1 border-2 border-ink px-4 font-bold active:bg-ink active:text-paper"
							>
								Share
							</button>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
