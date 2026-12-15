import { redirect } from 'next/navigation';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { AutoRefresh, Countdown } from '@/components/client';
import { MenuPicker } from '@/components/MenuPicker';
import { StepHeader } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getCurrentRound, getFavourites, getRoundState, participationOf } from '@/lib/data';
import { formatTime } from '@/lib/time';

export default function MenuPage() {
	return (
		<Suspense fallback={<main className="flex-1" />}>
			<Menu />
		</Suspense>
	);
}

async function Menu() {
	const user = await requireUser();
	const round = await getCurrentRound();
	if (!round) redirect('/');
	await io();
	const [state, favourites] = await Promise.all([getRoundState(round, new Date()), getFavourites(user.id)]);
	// Only an open round can be edited, and only by someone who hasn't passed.
	if (state.status !== 'open' || participationOf(state, user.id) === 'out') redirect('/');

	const lines = state.lines
		.filter((l) => l.userId === user.id)
		.map(({ id, itemCode, qty, unitCents, note }) => ({ id, itemCode, qty, unitCents, note }));

	return (
		<>
			<StepHeader current={2} />
			{/* Picks up an early close or cancel; the page then redirects home. */}
			<AutoRefresh />
			<main className="flex flex-1 flex-col px-5 pb-40 pt-4">
				<h1 className="display text-5xl">
					Pick your <span className="text-chilli">food</span>
				</h1>
				<p className="mb-5 mt-2">
					<Countdown cutoffIso={round.cutoffAt.toISOString()} cutoffLabel={formatTime(round.cutoffAt)} />
				</p>
				<MenuPicker roundId={round.id} lines={lines} favourites={favourites} />
			</main>
		</>
	);
}
