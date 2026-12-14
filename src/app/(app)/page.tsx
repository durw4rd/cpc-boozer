import Link from 'next/link';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { cancelRound, lockRound, markCalled, releaseCaller, reopenRound, setParticipation } from '@/app/actions';
import { AutoRefresh, Countdown, Submit } from '@/components/client';
import { grandTotal, PhoneScript } from '@/components/order';
import { StartForm } from '@/components/StartForm';
import { ActionBar, btn, ButtonLink, DishLine, Names, Screen, Section, Stamp, StepHeader, Title } from '@/components/ui';
import { requireUser, type SessionUser } from '@/lib/auth';
import { getCurrentRound, getRoundState, participationOf, type RoundState } from '@/lib/data';
import { nextStep, stepNumber, type Step } from '@/lib/flow';
import { euro } from '@/lib/money';
import { canStartToday, defaultCutoff, formatTime, reopenCutoff } from '@/lib/time';
import { totalsByPerson } from '@/lib/totals';
import { restaurant } from '@/menu/pie-nong-thai';

export default function HomePage() {
	return (
		<Suspense fallback={<Loading />}>
			<Home />
		</Suspense>
	);
}

function Loading() {
	return (
		<main className="flex flex-1 items-center justify-center">
			<span className="display animate-pulse text-3xl text-rule">Loading</span>
		</main>
	);
}

async function Home() {
	const user = await requireUser();
	const round = await getCurrentRound();
	await io(); // fresh clock per request
	const now = new Date();

	if (!round) {
		// Keep polling so this screen turns into "You in?" when someone else starts an order.
		return (
			<>
				<AutoRefresh />
				<StartScreen now={now} />
			</>
		);
	}

	const state = await getRoundState(round, now);
	const myLines = state.lines.filter((l) => l.userId === user.id);
	const step = nextStep({
		round: { status: round.status, cutoffAt: round.cutoffAt, callerId: round.callerId },
		me: { id: user.id, participation: participationOf(state, user.id), lineCount: myLines.length },
		now
	});

	return (
		<>
			<StepHeader current={stepNumber(step)} />
			<AutoRefresh />
			<StepScreen step={step} state={state} user={user} now={now} />
		</>
	);
}

function StepScreen({ step, state, user, now }: { step: Step; state: RoundState; user: SessionUser; now: Date }) {
	switch (step.kind) {
		case 'start':
			return <StartScreen now={now} />;
		case 'join':
			return <JoinScreen state={state} />;
		case 'out':
			return <OutScreen state={state} />;
		case 'pick':
			return <PickScreen state={state} />;
		case 'waiting':
			return <WaitingScreen state={state} user={user} />;
		case 'locked':
			return step.role === 'caller' ? (
				<CallerScreen state={state} user={user} now={now} />
			) : (
				<ClosedScreen state={state} user={user} now={now} unclaimed={step.role === 'unclaimed'} />
			);
		case 'called':
			return <CalledScreen state={state} user={user} now={now} />;
	}
}

// ── Screens ──

function StartScreen({ now }: { now: Date }) {
	if (!canStartToday(now)) {
		return (
			<Screen>
				<Title sub="The kitchen closes at 21:30, so there is no time left to order. Try again tomorrow.">
					Too late <span className="text-chilli">tonight</span>
				</Title>
			</Screen>
		);
	}
	return (
		<Screen>
			<Title sub="No order is running. Start one and everyone gets asked if they're in.">
				Hungry<span className="text-chilli">?</span>
			</Title>
			<StartForm defaultCutoff={defaultCutoff(now)} deliveryFee={euro(restaurant.deliveryCents)} />
		</Screen>
	);
}

function RoundInfo({ state }: { state: RoundState }) {
	return (
		<p className="text-lg">
			<Countdown cutoffIso={state.round.cutoffAt.toISOString()} cutoffLabel={formatTime(state.round.cutoffAt)} />
			<span className="text-mute">
				{' '}
				· {state.round.fulfilment === 'delivery' ? 'delivery' : 'pick-up'} · started by {state.createdBy?.name ?? '?'}
			</span>
		</p>
	);
}

function RoundForm({ action, roundId, children }: { action: (fd: FormData) => Promise<void>; roundId: string; children: React.ReactNode }) {
	return (
		<form action={action}>
			<input type="hidden" name="roundId" value={roundId} />
			{children}
		</form>
	);
}

function JoinScreen({ state }: { state: RoundState }) {
	return (
		<Screen>
			<Title>
				You <span className="text-chilli">in?</span>
			</Title>
			<RoundInfo state={state} />
			<Section label="In" right={state.in.length}>
				<Names people={state.in} />
			</Section>
			<MoreActions>
				<CancelOrder state={state} />
			</MoreActions>
			<ActionBar>
				<form action={setParticipation}>
					<input type="hidden" name="roundId" value={state.round.id} />
					<input type="hidden" name="status" value="in" />
					<input type="hidden" name="then" value="menu" />
					<Submit className={btn.primary}>I&apos;m in</Submit>
				</form>
				<form action={setParticipation}>
					<input type="hidden" name="roundId" value={state.round.id} />
					<input type="hidden" name="status" value="out" />
					<Submit className={btn.secondary}>Pass</Submit>
				</form>
			</ActionBar>
		</Screen>
	);
}

function OutScreen({ state }: { state: RoundState }) {
	return (
		<Screen>
			<Title sub="No food for you this time.">
				You&apos;re <span className="text-chilli">out</span>
			</Title>
			<RoundInfo state={state} />
			<Section label="In" right={state.in.length}>
				<Names people={state.in} />
			</Section>
			<MoreActions>
				<CancelOrder state={state} />
			</MoreActions>
			<ActionBar>
				<form action={setParticipation}>
					<input type="hidden" name="roundId" value={state.round.id} />
					<input type="hidden" name="status" value="in" />
					<input type="hidden" name="then" value="menu" />
					<Submit className={btn.secondary}>Changed my mind, I&apos;m in</Submit>
				</form>
			</ActionBar>
		</Screen>
	);
}

function PickScreen({ state }: { state: RoundState }) {
	return (
		<Screen>
			<Title sub="Pick by number. Every dish shows its English and Thai name.">
				Pick your <span className="text-chilli">food</span>
			</Title>
			<RoundInfo state={state} />
			<MoreActions>
				<CancelOrder state={state} />
			</MoreActions>
			<ActionBar>
				<ButtonLink href="/menu">Open the menu</ButtonLink>
				<form action={setParticipation}>
					<input type="hidden" name="roundId" value={state.round.id} />
					<input type="hidden" name="status" value="out" />
					<Submit className={btn.quiet + ' w-full justify-center'}>Actually, I&apos;ll pass</Submit>
				</form>
			</ActionBar>
		</Screen>
	);
}

function WaitingScreen({ state, user }: { state: RoundState; user: SessionUser }) {
	const mine = state.lines.filter((l) => l.userId === user.id);
	const myTotal = totalsByPerson(state.lines, state.deliveryFeeCents).find((t) => t.userId === user.id);
	return (
		<Screen>
			<Title>
				You&apos;re <span className="text-chilli">in</span>
			</Title>
			<RoundInfo state={state} />

			<Section label="Your food" right={myTotal ? euro(myTotal.totalCents) : undefined}>
				{mine.map((l) => (
					<DishLine key={l.id} code={l.itemCode} qty={l.qty} unitCents={l.unitCents} note={l.note} />
				))}
				{myTotal && myTotal.deliveryCents > 0 && (
					<p className="text-right text-sm text-mute">incl. {euro(myTotal.deliveryCents)} delivery share so far</p>
				)}
				<Link href="/menu" className={btn.quiet}>
					Change my food
				</Link>
			</Section>

			<Section label="In" right={state.in.length}>
				<Names people={state.in} />
			</Section>
			{state.unanswered.length > 0 && (
				<Section label="Still deciding" right={state.unanswered.length}>
					<Names people={state.unanswered} />
				</Section>
			)}

			<Section label="Everyone done?">
				<p className="py-2 text-mute">
					The order closes by itself at {formatTime(state.round.cutoffAt)}. If everyone has picked, close it now and call it in yourself.
				</p>
				<RoundForm action={lockRound} roundId={state.round.id}>
					<Submit className={btn.secondary}>Close now, I&apos;ll call</Submit>
				</RoundForm>
			</Section>

			<MoreActions>
				<form action={setParticipation}>
					<input type="hidden" name="roundId" value={state.round.id} />
					<input type="hidden" name="status" value="out" />
					<Submit className={btn.quiet}>Pass after all (removes your food)</Submit>
				</form>
				<CancelOrder state={state} />
			</MoreActions>

			<ActionBar>
				<ButtonLink href="/overview">See the whole order</ButtonLink>
			</ActionBar>
		</Screen>
	);
}

/** Secondary actions, folded away so the one primary action stays obvious. */
function MoreActions({ children }: { children: React.ReactNode }) {
	return (
		<details className="mt-8 text-mute">
			<summary className="min-h-12 cursor-pointer py-3 font-semibold">More</summary>
			{children}
		</details>
	);
}

/** Anyone can call the order off: nobody's hungry, nobody's ordered, or the restaurant said no. */
function CancelOrder({ state }: { state: RoundState }) {
	return (
		<RoundForm action={cancelRound} roundId={state.round.id}>
			<Submit className={btn.quiet}>Cancel the whole order</Submit>
		</RoundForm>
	);
}

/** Reopen button, labelled with the time it would reopen until. Hidden when it's too late tonight. */
function Reopen({ state, now }: { state: RoundState; now: Date }) {
	const until = reopenCutoff(now, state.round.cutoffAt);
	if (!until) return null;
	return (
		<RoundForm action={reopenRound} roundId={state.round.id}>
			<Submit className={btn.quiet}>Reopen until {formatTime(until)}</Submit>
		</RoundForm>
	);
}

function CallerScreen({ state, user, now }: { state: RoundState; user: SessionUser; now: Date }) {
	return (
		<Screen>
			<Title sub="Read the numbers out. The restaurant knows the Thai names and the Dutch words under them.">
				Call it <span className="text-chilli">in</span>
			</Title>
			<PhoneScript state={state} meId={user.id} />
			<MoreActions>
				<RoundForm action={releaseCaller} roundId={state.round.id}>
					<Submit className={btn.quiet}>Let someone else call</Submit>
				</RoundForm>
				<Reopen state={state} now={now} />
				<CancelOrder state={state} />
			</MoreActions>
			<ActionBar>
				<RoundForm action={markCalled} roundId={state.round.id}>
					<Submit className={btn.primary}>Done, it&apos;s ordered</Submit>
				</RoundForm>
			</ActionBar>
		</Screen>
	);
}

function ClosedScreen({ state, user, now, unclaimed }: { state: RoundState; user: SessionUser; now: Date; unclaimed: boolean }) {
	const mine = state.lines.filter((l) => l.userId === user.id);
	return (
		<Screen>
			<div className="mb-3">
				<Stamp>Closed</Stamp>
			</div>
			{unclaimed ? (
				<Title sub="Someone has to phone the restaurant. It takes two minutes.">
					Who&apos;s <span className="text-chilli">calling?</span>
				</Title>
			) : (
				<Title sub={`Order closed. ${state.caller?.name} is phoning it in.`}>
					{state.caller?.name} is <span className="text-chilli">calling</span>
				</Title>
			)}
			<p className="text-lg">
				<span className="display text-3xl">{euro(grandTotal(state))}</span>
				<span className="text-mute"> total · {state.lines.reduce((s, l) => s + l.qty, 0)} items</span>
			</p>

			{mine.length > 0 && (
				<Section label="Your food">
					{mine.map((l) => (
						<DishLine key={l.id} code={l.itemCode} qty={l.qty} unitCents={l.unitCents} note={l.note} />
					))}
				</Section>
			)}

			<Link href="/overview" className={`${btn.quiet} mt-4`}>
				See the whole order
			</Link>

			<MoreActions>
				<Reopen state={state} now={now} />
				<CancelOrder state={state} />
			</MoreActions>

			{unclaimed && (
				<ActionBar>
					<RoundForm action={lockRound} roundId={state.round.id}>
						<Submit className={btn.primary}>I&apos;ll call it in</Submit>
					</RoundForm>
				</ActionBar>
			)}
		</Screen>
	);
}

function CalledScreen({ state, user, now }: { state: RoundState; user: SessionUser; now: Date }) {
	const me = totalsByPerson(state.lines, state.deliveryFeeCents).find((t) => t.userId === user.id);
	const isCaller = state.caller?.id === user.id;
	return (
		<Screen>
			<div className="mb-3">
				<Stamp tone="chilli">Called in</Stamp>
			</div>
			<Title sub={state.round.calledAt ? `${state.caller?.name ?? 'Someone'} ordered at ${formatTime(state.round.calledAt)}.` : undefined}>
				Food&apos;s <span className="text-chilli">coming</span>
			</Title>
			{isCaller && (
				<p className="mb-2 text-lg">
					You paid <strong>{euro(grandTotal(state))}</strong>. Collect{' '}
					<strong>{euro(grandTotal(state) - (me?.totalCents ?? 0))}</strong> from the others.
				</p>
			)}
			{me ? (
				<Section label={isCaller ? 'Your share' : `You owe ${state.caller?.name ?? 'the caller'}`} right={euro(me.totalCents)}>
					{me.lines.map((l) => (
						<DishLine key={l.id} code={l.itemCode} qty={l.qty} unitCents={l.unitCents} note={l.note} />
					))}
				</Section>
			) : (
				<p className="text-lg text-mute">You didn&apos;t order this time.</p>
			)}
			{canStartToday(now) && (
				<details className="mt-8">
					<summary className="min-h-12 cursor-pointer py-3 font-semibold text-mute">Start another order</summary>
					<StartForm defaultCutoff={defaultCutoff(now)} deliveryFee={euro(restaurant.deliveryCents)} pinned={false} />
				</details>
			)}
			<ActionBar>
				<ButtonLink href="/overview" variant="secondary">
					See the whole order
				</ButtonLink>
			</ActionBar>
		</Screen>
	);
}
