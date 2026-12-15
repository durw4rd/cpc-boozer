import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { euro } from '@/lib/money';
import { getItem, proteinOf, type Protein } from '@/menu/pie-nong-thai';

export const btn = {
	primary:
		'flex h-16 w-full items-center justify-center bg-chilli px-5 display text-[1.75rem] text-paper transition active:translate-y-px active:bg-chilli-dark disabled:opacity-60',
	secondary:
		'flex h-14 w-full items-center justify-center border-2 border-ink px-5 display text-xl transition active:bg-ink active:text-paper disabled:opacity-60',
	quiet: 'inline-flex min-h-12 items-center text-base font-semibold underline decoration-2 underline-offset-4'
};

export function ButtonLink({ variant = 'primary', className = '', ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof btn }) {
	return <Link {...props} className={`${btn[variant]} ${className}`} />;
}

const STEPS = ['In?', 'Food', 'Order'] as const;

/** 01 IN? — 02 FOOD — 03 ORDER. `current` 0 hides it. */
export function StepHeader({ current }: { current: 0 | 1 | 2 | 3 }) {
	if (current === 0) return null;
	return (
		<ol className="flex items-center gap-2 px-5 pt-2 text-sm font-semibold uppercase tracking-wider" aria-label="Progress">
			{STEPS.map((label, i) => {
				const n = i + 1;
				const state = n < current ? 'done' : n === current ? 'now' : 'todo';
				return (
					<li key={label} className="flex flex-1 items-center gap-2" aria-current={state === 'now' ? 'step' : undefined}>
						<span
							className={`display text-2xl ${state === 'now' ? 'text-chilli' : state === 'done' ? 'text-ink' : 'text-rule'}`}
						>
							{String(n).padStart(2, '0')}
						</span>
						<span className={state === 'todo' ? 'text-mute' : 'text-ink'}>{label}</span>
						{n < 3 && <span className={`h-0.5 flex-1 ${n < current ? 'bg-ink' : 'bg-rule'}`} />}
					</li>
				);
			})}
		</ol>
	);
}

export function Screen({ children }: { children: ReactNode }) {
	return <main className="animate-rise flex flex-1 flex-col px-5 pb-48 pt-6">{children}</main>;
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
	return (
		<header className="mb-6">
			<h1 className="display text-[clamp(3.25rem,16vw,4.5rem)]">{children}</h1>
			{sub && <p className="mt-3 text-lg leading-snug text-mute">{sub}</p>}
		</header>
	);
}

/** Full-width actions pinned to the bottom, in thumb reach. */
export function ActionBar({ children }: { children: ReactNode }) {
	return (
		<div className="fixed inset-x-0 bottom-0 z-20">
			<div className="pb-safe mx-auto flex max-w-[480px] flex-col gap-2 border-t-2 border-ink bg-paper px-5 pt-3">
				{children}
			</div>
		</div>
	);
}

export function Section({ label, children, right }: { label: string; children: ReactNode; right?: ReactNode }) {
	return (
		<section className="mt-8">
			<div className="flex items-baseline justify-between border-b-2 border-ink pb-1">
				<h2 className="text-sm font-bold uppercase tracking-widest">{label}</h2>
				{right && <span className="text-sm font-semibold">{right}</span>}
			</div>
			<div className="mt-2">{children}</div>
		</section>
	);
}

export function Stamp({ children, tone = 'ink' }: { children: ReactNode; tone?: 'ink' | 'chilli' }) {
	return (
		<span
			className={`inline-block -rotate-2 border-[3px] px-2 py-0.5 display text-xl ${tone === 'chilli' ? 'border-chilli text-chilli' : 'border-ink text-ink'}`}
		>
			{children}
		</span>
	);
}

const PROTEIN_DOT: Record<Protein, string> = {
	tofu: 'bg-p-tofu',
	chicken: 'bg-p-chicken',
	beef: 'bg-p-beef',
	shrimp: 'bg-p-shrimp',
	seafood: 'bg-p-seafood',
	veg: 'bg-p-veg'
};

/** A small coloured dot for the protein. Decorative: the protein is always written next to it. */
export function ProteinDot({ code, className = '' }: { code: string; className?: string }) {
	const item = getItem(code);
	const protein = item && proteinOf(item);
	if (!protein) return null;
	return (
		<span
			aria-hidden
			title={protein}
			className={`inline-block size-3 shrink-0 rounded-full border border-current/25 align-[-0.05em] ${PROTEIN_DOT[protein]} ${className}`}
		/>
	);
}

/** Number first, then English name + protein, then the Thai name and Dutch word as printed on the menu. */
export function DishLine({
	code,
	qty,
	unitCents,
	note,
	big = false
}: {
	code: string;
	qty?: number;
	unitCents?: number;
	note?: string | null;
	big?: boolean;
}) {
	const item = getItem(code);
	const english = item ? (item.labelEn ? `${item.englishName} · ${item.labelEn}` : item.englishName) : `Item ${code}`;
	const thai = item ? [item.thaiName, item.labelNl].filter(Boolean).join(' · ') : '';
	return (
		<div className="flex items-start gap-3 border-b border-rule py-3 last:border-b-0">
			<span className={`display shrink-0 tabular-nums ${big ? 'w-20 text-4xl' : 'w-14 text-3xl'}`}>{code}</span>
			<div className="min-w-0 flex-1">
				<div className={`font-semibold leading-tight ${big ? 'text-xl' : 'text-base'}`}>
					<ProteinDot code={code} className="mr-1.5" />
					{english}
				</div>
				<div className="text-sm text-mute">{thai}</div>
				{note && <div className="mt-1 text-sm font-semibold text-chilli-dark">Note: {note}</div>}
			</div>
			{qty !== undefined && (
				<div className="shrink-0 text-right">
					<div className={`display ${big ? 'text-4xl' : 'text-2xl'}`}>{qty}×</div>
					{unitCents !== undefined && <div className="text-sm tabular-nums text-mute">{euro(qty * unitCents)}</div>}
				</div>
			)}
		</div>
	);
}

export function Names({ people, empty = 'Nobody yet' }: { people: { id: string; name: string }[]; empty?: string }) {
	if (people.length === 0) return <p className="py-2 text-mute">{empty}</p>;
	return (
		<ul className="flex flex-wrap gap-2 py-2">
			{people.map((p) => (
				<li key={p.id} className="border-2 border-ink px-2 py-1 text-sm font-semibold">
					{p.name}
				</li>
			))}
		</ul>
	);
}
