'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import type { FormState } from '@/app/actions';
import { Submit } from './client';
import { btn } from './ui';

export function AuthForm({
	action,
	mode
}: {
	action: (prev: FormState, fd: FormData) => Promise<FormState>;
	mode: 'login' | 'register';
}) {
	const [state, formAction] = useActionState<FormState, FormData>(action, null);
	return (
		<form action={formAction} key={state?.values?.name ?? ''} className="flex flex-col gap-5">
			<label className="block">
				<span className="text-sm font-bold uppercase tracking-widest">Name</span>
				<input
					name="name"
					required
					defaultValue={state?.values?.name}
					autoComplete="username"
					autoCapitalize="words"
					className="mt-2 block h-14 w-full border-2 border-ink bg-paper px-4 text-lg"
				/>
			</label>
			<label className="block">
				<span className="text-sm font-bold uppercase tracking-widest">Password</span>
				<input
					name="password"
					type="password"
					required
					minLength={mode === 'register' ? 6 : undefined}
					autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
					className="mt-2 block h-14 w-full border-2 border-ink bg-paper px-4 text-lg"
				/>
			</label>
			{state?.error && (
				<p role="alert" className="border-2 border-chilli p-3 font-semibold text-chilli-dark">
					{state.error}
				</p>
			)}
			<Submit className={btn.primary} pendingText="…">
				{mode === 'login' ? 'Sign in' : 'Create account'}
			</Submit>
			<Link href={mode === 'login' ? '/register' : '/login'} className={`${btn.quiet} justify-center`}>
				{mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
			</Link>
			{mode === 'login' && (
				<Link href="/forgot" className={`${btn.quiet} -mt-3 justify-center text-mute`}>
					Forgot your password?
				</Link>
			)}
		</form>
	);
}
