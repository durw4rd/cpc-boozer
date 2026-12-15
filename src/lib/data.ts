import 'server-only';
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { getItem } from '@/menu/pie-nong-thai';
import { db } from './db';
import { favourites, orderLines, participants, rounds, users, type Round } from './db/schema';
import { effectiveStatus } from './flow';
import type { Line } from './totals';

/** How long a called-in order stays on screen before the app offers a new round. */
const CALLED_VISIBLE_HOURS = 6;

/**
 * The open or locked round. Otherwise the newest round, if it was called in during the last
 * few hours (so people can still see what they owe). A newer cancelled round hides older ones.
 */
export async function getCurrentRound(): Promise<Round | null> {
	const [active] = await db()
		.select()
		.from(rounds)
		.where(inArray(rounds.status, ['open', 'locked']))
		.orderBy(desc(rounds.createdAt))
		.limit(1);
	if (active) return active;

	const [latest] = await db()
		.select()
		.from(rounds)
		.where(
			and(
				eq(rounds.status, 'called'),
				gt(rounds.calledAt, sql`now() - make_interval(hours => ${CALLED_VISIBLE_HOURS})`),
				sql`not exists (select 1 from ${rounds} newer where newer.created_at > ${rounds.createdAt})`
			)
		)
		.limit(1);
	return latest ?? null;
}

export type Person = { id: string; name: string };

export type RoundState = {
	round: Round;
	status: Round['status'];
	people: Person[];
	in: Person[];
	out: Person[];
	/** Everyone registered who has not said in or out. */
	unanswered: Person[];
	lines: Line[];
	caller: Person | null;
	createdBy: Person | null;
};

export async function getRoundState(round: Round, now: Date): Promise<RoundState> {
	const [people, parts, lineRows] = await Promise.all([
		db().select({ id: users.id, name: users.name }).from(users).orderBy(asc(users.name)),
		db()
			.select({ userId: participants.userId, status: participants.status })
			.from(participants)
			.where(eq(participants.roundId, round.id)),
		db()
			.select({
				id: orderLines.id,
				userId: orderLines.userId,
				userName: users.name,
				itemCode: orderLines.itemCode,
				qty: orderLines.qty,
				unitCents: orderLines.unitCents,
				note: orderLines.note
			})
			.from(orderLines)
			.innerJoin(users, eq(orderLines.userId, users.id))
			// Only food of people who are in counts. Passing deletes your lines, but a pass racing an
			// add from another tab could leave one behind; it must not reach the order.
			.innerJoin(
				participants,
				and(
					eq(participants.roundId, orderLines.roundId),
					eq(participants.userId, orderLines.userId),
					eq(participants.status, 'in')
				)
			)
			.where(eq(orderLines.roundId, round.id))
			.orderBy(asc(orderLines.createdAt))
	]);

	const statusOf = new Map(parts.map((p) => [p.userId, p.status]));
	const byId = new Map(people.map((p) => [p.id, p]));
	return {
		round,
		status: effectiveStatus(round, now),
		people,
		in: people.filter((p) => statusOf.get(p.id) === 'in'),
		out: people.filter((p) => statusOf.get(p.id) === 'out'),
		unanswered: people.filter((p) => !statusOf.has(p.id)),
		lines: lineRows,
		caller: round.callerId ? (byId.get(round.callerId) ?? null) : null,
		createdBy: byId.get(round.createdBy) ?? null
	};
}

export function participationOf(state: RoundState, userId: string): 'in' | 'out' | null {
	if (state.in.some((p) => p.id === userId)) return 'in';
	if (state.out.some((p) => p.id === userId)) return 'out';
	return null;
}

/** The user's starred menu numbers that are still on the menu, oldest first. */
export async function getFavourites(userId: string): Promise<string[]> {
	const rows = await db()
		.select({ code: favourites.itemCode })
		.from(favourites)
		.where(eq(favourites.userId, userId))
		.orderBy(asc(favourites.createdAt));
	return rows.map((r) => r.code).filter((code) => getItem(code));
}
