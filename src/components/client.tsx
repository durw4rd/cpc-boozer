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

export function CopyButton({ text, className }: { text: string; className: string }) {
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
			{copied ? 'Copied' : 'Copy as text'}
		</button>
	);
}

export function Tabs({ tabs }: { tabs: { id: string; label: string; content: ReactNode }[] }) {
	const [active, setActive] = useState(tabs[0]?.id);
	return (
		<div>
			<div role="tablist" className="sticky top-0 z-10 -mx-5 flex border-b-2 border-ink bg-paper px-5">
				{tabs.map((t) => (
					<button
						key={t.id}
						role="tab"
						type="button"
						aria-selected={t.id === active}
						onClick={() => setActive(t.id)}
						className={`h-12 flex-1 display text-xl ${t.id === active ? 'bg-ink text-paper' : 'text-ink'}`}
					>
						{t.label}
					</button>
				))}
			</div>
			{tabs.map((t) => (
				<div key={t.id} role="tabpanel" hidden={t.id !== active} className="pt-2">
					{t.content}
				</div>
			))}
		</div>
	);
}
