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

/** 16×16 line drawings, one per protein. Stroke only, in the text colour. */
const PROTEIN_ICON: Record<Protein, ReactNode> = {
	// A cube.
	tofu: <path d="M8 1.75 13.75 4.75v6.5L8 14.25 2.25 11.25v-6.5Zm-5.75 3L8 7.75l5.75-3M8 7.75v6.5" />,
	// A drumstick.
	chicken: (
		<>
			<path d="M6.5 9.5C4.6 7 5.6 2.6 9.4 2.1c3.4-.4 5.1 2.8 4.2 5.2-.9 2.4-4.4 3.6-7.1 2.2Z" />
			<path d="m6.5 9.5-2.3 2.3" />
			<circle cx="3.2" cy="11.5" r="1.15" />
			<circle cx="4.5" cy="12.8" r="1.15" />
		</>
	),
	// A T-bone steak.
	beef: (
		<>
			<path d="M2.25 8.5c0-3.6 2.9-6.25 6.4-6.25 3.1 0 5.1 2 5.1 4.6 0 2.1-1.2 3.3-2.4 4.4-1.4 1.3-2.4 2.5-4.6 2.5-2.7 0-4.5-2.1-4.5-5.25Z" />
			<circle cx="9.25" cy="6.5" r="1.5" />
		</>
	),
	// A curled shrimp with a tail fin.
	shrimp: (
		<>
			<path d="M12.4 4.6A5.5 5.5 0 1 0 7.6 13.9L8 11.3a2.8 2.8 0 1 1 2.5-4.8Z" />
			<path d="M3 8.5h2.7M4.6 4.6l1.9 1.9M4.6 12.4l1.9-1.9M7.8 12.6l2.7-1.3v3.4ZM12.4 4.6c1.2-.6 2-1.6 2.5-3" />
		</>
	),
	// A fish.
	seafood: (
		<>
			<path d="M1.75 8c1.8-2.7 4.1-4 6.6-4 2.2 0 3.7 1.2 4.4 2.4L15 4.5v7L12.75 9.6C12 10.8 10.5 12 8.35 12c-2.5 0-4.8-1.3-6.6-4Z" />
			<circle cx="5.25" cy="7.4" r=".6" fill="currentColor" stroke="none" />
		</>
	),
	// A leaf.
	veg: <path d="M2.5 13.5C2.5 6.5 6.5 2.5 13.5 2.5c0 7-4 11-11 11Zm0 0 6.5-6.5" />
};

/** A small line icon for the protein. Decorative: the protein is always written next to it. */
export function ProteinIcon({ code, className = '' }: { code: string; className?: string }) {
	const item = getItem(code);
	const protein = item && proteinOf(item);
	return protein ? <ProteinGlyph protein={protein} className={className} /> : null;
}

export function ProteinGlyph({ protein, className = '' }: { protein: Protein; className?: string }) {
	return (
		<svg
			aria-hidden
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.4}
			strokeLinecap="round"
			strokeLinejoin="round"
			className={`inline-block size-[1.1em] shrink-0 align-[-0.17em] ${className}`}
		>
			{PROTEIN_ICON[protein]}
		</svg>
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
					<ProteinIcon code={code} className="mr-1.5" />
					{english}
				</div>
				<div className="text-sm text-mute">{thai}</div>
				{note && <div className="mt-1 text-sm font-semibold text-chilli-dark">Note: {note}</div>}
			</div>
			{qty !== undefined && (
				<div className="shrink-0 text-right">
					<div className={`display ${big ? 'text-4xl' : 'text-2xl'}`}>
						{qty}
						<Times />
					</div>
					{unitCents !== undefined && <div className="text-sm tabular-nums text-mute">{euro(qty * unitCents)}</div>}
				</div>
			)}
		</div>
	);
}

/** "×" after a count. Anton has no × glyph, so it comes from the body font. */
export function Times() {
	return <span className="font-sans text-[0.7em] font-bold">×</span>;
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
