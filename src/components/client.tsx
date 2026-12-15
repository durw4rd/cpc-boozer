'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

/** Submit button that shows a pending state while its form's Server Action runs. */
export function Submit({ children, className, pendingText = '…', ...rest }: { children: ReactNode; className: string; pendingText?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
	const { pending } = useFormStatus();
	return (
		<button type="submit" disabled={pending} aria-busy={pending} className={className} {...rest}>
			{pending ? pendingText : children}
		</button>
	);
}

/** Re-fetches the page every `seconds` while the tab is visible, so everyone sees the same state. */
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
	const router = useRouter();
	useEffect(() => {
		const tick = () => {
			if (document.visibilityState === 'visible') router.refresh();
		};
		const id = setInterval(tick, seconds * 1000);
		document.addEventListener('visibilitychange', tick);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', tick);
		};
	}, [router, seconds]);
	return null;
}

function minutesLeft(cutoffMs: number): number {
	return Math.ceil((cutoffMs - Date.now()) / 60000);
}

/** "18:30 · 23 min left". Refreshes the page when the cut-off passes. */
export function Countdown({ cutoffIso, cutoffLabel }: { cutoffIso: string; cutoffLabel: string }) {
	const router = useRouter();
	const cutoffMs = new Date(cutoffIso).getTime();
	const [left, setLeft] = useState<number | null>(null);
	useEffect(() => {
		const update = () => {
			const m = minutesLeft(cutoffMs);
			setLeft(m);
			if (m <= 0) router.refresh();
		};
		update();
		const id = setInterval(update, 15000);
		return () => clearInterval(id);
	}, [cutoffMs, router]);

	const urgent = left !== null && left <= 10;
	return (
		<span className={urgent ? 'font-bold text-chilli-dark' : 'font-semibold'}>
			Closes {cutoffLabel}
			{left !== null && left > 0 && <> · {left} min left</>}
		</span>
	);
}

export function CopyButton({ text, className, label = 'Copy as text' }: { text: string; className: string; label?: string }) {
	const [copied, setCopied] = useState(false);
	return (
		<button
			type="button"
			className={className}
			onClick={async () => {
				try {
					await navigator.clipboard.writeText(text);
					setCopied(true);
					setTimeout(() => setCopied(false), 2000);
				} catch {
					setCopied(false);
				}
			}}
		>
			{copied ? 'Copied' : label}
		</button>
	);
}
