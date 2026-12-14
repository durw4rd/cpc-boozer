import Link from 'next/link';
import { redirect } from 'next/navigation';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { AutoRefresh, Tabs } from '@/components/client';
import { People, PhoneScript } from '@/components/order';
import { btn, Stamp } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getCurrentRound, getRoundState } from '@/lib/data';
import { formatDay, formatTime } from '@/lib/time';

export default function OverviewPage() {
	return (
		<Suspense fallback={<main className="flex-1" />}>
			<Overview />
		</Suspense>
	);
}

const STAMP = { open: 'Open', locked: 'Closed', called: 'Called in', cancelled: 'Cancelled' } as const;

async function Overview() {
	const user = await requireUser();
	const round = await getCurrentRound();
	if (!round) redirect('/');
	await io();
	const state = await getRoundState(round, new Date());

	return (
		<main className="animate-rise flex flex-1 flex-col px-5 pb-36 pt-4">
			<AutoRefresh />
			<div className="mb-2 flex items-center justify-between">
				<Stamp tone={state.status === 'called' ? 'chilli' : 'ink'}>{STAMP[state.status]}</Stamp>
				<span className="text-sm text-mute">
					{formatDay(round.createdAt)} · closes {formatTime(round.cutoffAt)}
				</span>
			</div>
			<h1 className="display mb-4 text-6xl">
				The <span className="text-chilli">order</span>
			</h1>
			<Tabs
				tabs={[
					{ id: 'people', label: 'By person', content: <People state={state} meId={user.id} /> },
					{ id: 'script', label: 'Phone script', content: <PhoneScript state={state} meId={user.id} /> }
				]}
			/>
			<div className="fixed inset-x-0 bottom-0 z-20">
				<div className="pb-safe mx-auto max-w-[480px] border-t-2 border-ink bg-paper px-5 pt-3">
					<Link href="/" className={btn.secondary}>
						← Back
					</Link>
				</div>
			</div>
		</main>
	);
}
