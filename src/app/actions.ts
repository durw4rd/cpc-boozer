'use server';

import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { getItem } from '@/menu/pie-nong-thai';
import { requireUser } from '@/lib/auth';
import { db, transaction } from '@/lib/db';
import { FULFILMENTS, orderLines, participants, rounds, type Fulfilment } from '@/lib/db/schema';
import { canStartToday, reopenCutoff, validateCutoff } from '@/lib/time';

/** Returned by form actions. `values` echoes the submitted fields so the form can keep them after an error. */
export type FormState = { error: string; values?: Record<string, string> } | null;

const MAX_QTY = 20;
const MAX_NOTE = 120;

function field(fd: FormData, name: string): string {
	const v = fd.get(name);
	return typeof v === 'string' ? v.trim() : '';
}

function isUniqueViolation(e: unknown): boolean {
	const err = e as { code?: string; cause?: { code?: string } };
	return err?.code === '23505' || err?.cause?.code === '23505';
}

/**
 * SQL guard: the round exists, is open and its cut-off has not passed. Evaluated by Postgres.
 * `for share` locks the round row for the rest of the statement, so closing the round (an UPDATE
 * on that row) waits for an in-flight line edit to commit, and an edit that queued behind a close
 * re-checks the new status and does nothing. Whoever sees a closed order sees it frozen.
 */
function roundIsOpen(roundId: string) {
	return sql`exists (select 1 from ${rounds} r where r.id = ${roundId} and r.status = 'open' and r.cutoff_at > now() for share)`;
}

/** Rows returned by a raw `... returning` statement. Same shape for the Neon HTTP and pg drivers. */
function rowCount(result: unknown): number {
	return (result as { rows?: unknown[] }).rows?.length ?? 0;
}

// ── Round lifecycle ──

export async function startRound(_prev: FormState, fd: FormData): Promise<FormState> {
	const user = await requireUser();
	const now = new Date();
	if (!canStartToday(now)) return { error: 'Too late for tonight. The kitchen closes at 21:30.' };

	const f = field(fd, 'fulfilment');
	const values = { cutoff: field(fd, 'cutoff'), fulfilment: f };
	const check = validateCutoff(values.cutoff, now);
	if (!check.ok) return { error: check.error, values };

	const fulfilment: Fulfilment = (FULFILMENTS as readonly string[]).includes(f) ? (f as Fulfilment) : 'delivery';

	let roundId: string;
	try {
		const [row] = await db()
			.insert(rounds)
			.values({ createdBy: user.id, cutoffAt: check.cutoff, fulfilment })
			.returning({ id: rounds.id });
		roundId = row.id;
	} catch (e) {
		if (isUniqueViolation(e)) {
			refresh();
			return { error: 'Someone just started an order. Join that one.', values };
		}
		throw e;
	}

	// Starting an order means you're in.
	await db().insert(participants).values({ roundId, userId: user.id, status: 'in' }).onConflictDoNothing();
	redirect('/menu');
}

/** Close the order now and take on calling it in. Also used to claim an order that closed at its cut-off. */
export async function lockRound(fd: FormData): Promise<void> {
	const user = await requireUser();
	const roundId = field(fd, 'roundId');
	await db()
		.update(rounds)
		.set({ status: 'locked', callerId: user.id, lockedAt: sql`coalesce(${rounds.lockedAt}, now())` })
		.where(and(eq(rounds.id, roundId), inArray(rounds.status, ['open', 'locked']), isNull(rounds.callerId)));
	refresh();
}

/** The caller hands the call back to the group. */
export async function releaseCaller(fd: FormData): Promise<void> {
	const user = await requireUser();
	const roundId = field(fd, 'roundId');
	await db()
		.update(rounds)
		.set({ callerId: null })
		.where(and(eq(rounds.id, roundId), eq(rounds.status, 'locked'), eq(rounds.callerId, user.id)));
	refresh();
}

/** Reopen a closed order for another 15 minutes, never past the latest cut-off (21:00). */
export async function reopenRound(fd: FormData): Promise<void> {
	await requireUser();
	const roundId = field(fd, 'roundId');
	const [round] = await db().select({ cutoffAt: rounds.cutoffAt }).from(rounds).where(eq(rounds.id, roundId));
	if (!round) return;
	const cutoffAt = reopenCutoff(new Date(), round.cutoffAt);
	if (!cutoffAt) return; // too late tonight; the UI hides the button
	await db()
		.update(rounds)
		.set({ status: 'open', callerId: null, lockedAt: null, cutoffAt })
		.where(and(eq(rounds.id, roundId), inArray(rounds.status, ['open', 'locked'])));
	refresh();
}

/** Only the caller can mark the order as phoned in. */
export async function markCalled(fd: FormData): Promise<void> {
	const user = await requireUser();
	const roundId = field(fd, 'roundId');
	await db()
		.update(rounds)
		.set({ status: 'called', calledAt: sql`now()` })
		.where(
			and(
				eq(rounds.id, roundId),
				inArray(rounds.status, ['open', 'locked']),
				eq(rounds.callerId, user.id)
			)
		);
	refresh();
}

export async function cancelRound(fd: FormData): Promise<void> {
	await requireUser();
	const roundId = field(fd, 'roundId');
	await db()
		.update(rounds)
		.set({ status: 'cancelled' })
		.where(and(eq(rounds.id, roundId), inArray(rounds.status, ['open', 'locked'])));
	redirect('/');
}

export async function setFulfilment(fd: FormData): Promise<void> {
	await requireUser();
	const roundId = field(fd, 'roundId');
	const f = field(fd, 'fulfilment');
	if (!(FULFILMENTS as readonly string[]).includes(f)) return;
	await db()
		.update(rounds)
		.set({ fulfilment: f as Fulfilment })
		.where(and(eq(rounds.id, roundId), inArray(rounds.status, ['open', 'locked'])));
	refresh();
}

// ── Participation ──

export async function setParticipation(fd: FormData): Promise<void> {
	const user = await requireUser();
	const roundId = field(fd, 'roundId');
	const status = field(fd, 'status') === 'in' ? 'in' : 'out';

	// One statement, so passing and dropping your food either both happen or neither does.
	const dropLines =
		status === 'out'
			? sql`, dropped as (
					delete from ${orderLines}
					where round_id = ${roundId} and user_id = ${user.id} and exists (select 1 from p)
				)`
			: sql``;
	const result = await db().execute(sql`
		with p as (
			insert into ${participants} (round_id, user_id, status, updated_at)
			select ${roundId}, ${user.id}, ${status}, now()
			where ${roundIsOpen(roundId)}
			on conflict (round_id, user_id) do update set status = excluded.status, updated_at = now()
			returning 1
		)${dropLines}
		select 1 from p
	`);

	if (rowCount(result) > 0 && status === 'in' && field(fd, 'then') === 'menu') redirect('/menu');
	refresh();
}

// ── Order lines (own lines only, open rounds only) ──

export async function addLine(roundId: string, code: string): Promise<void> {
	const user = await requireUser();
	const item = getItem(code);
	if (!item) throw new Error('Unknown menu item');
	const step = item.minQty ?? 1;

	// One transaction, so adds from two tabs can't both miss the existing line and insert twice.
	await transaction([
		// Picking food means you're in. The upsert locks my participant row until the transaction
		// ends, so a second add (or a pass) from another tab waits here, then sees this one's line.
		sql`
			insert into ${participants} (round_id, user_id, status, updated_at)
			select ${roundId}, ${user.id}, 'in', now()
			where ${roundIsOpen(roundId)}
			on conflict (round_id, user_id) do update set status = 'in', updated_at = now()
		`,
		// Bump the oldest note-less line for the same item (the one the picker shows), or add one if
		// the bump found none. One statement, so the insert depends only on what the bump did.
		sql`
			with bumped as (
				update ${orderLines} set qty = least(qty + 1, ${MAX_QTY})
				where id = (
					select id from ${orderLines}
					where round_id = ${roundId} and user_id = ${user.id} and item_code = ${code} and note is null
					order by created_at, id
					limit 1
				)
				and note is null -- re-checked if another tab saved a note on that line meanwhile
				and ${roundIsOpen(roundId)}
				returning 1
			)
			insert into ${orderLines} (round_id, user_id, item_code, qty, unit_cents)
			select ${roundId}, ${user.id}, ${code}, ${step}, ${item.cents}
			where ${roundIsOpen(roundId)}
			and not exists (select 1 from bumped)
		`
	]);
	refresh();
}

/**
 * One more (+1) or one less (-1). A delta, not a new total, so taps from two tabs both count.
 * Dropping below the item's minimum removes the line.
 */
export async function changeLineQty(lineId: string, delta: number): Promise<void> {
	const user = await requireUser();
	if (delta !== 1 && delta !== -1) return;
	const [line] = await db()
		.select({ roundId: orderLines.roundId, itemCode: orderLines.itemCode })
		.from(orderLines)
		.where(and(eq(orderLines.id, lineId), eq(orderLines.userId, user.id)));
	if (!line) return;

	const min = getItem(line.itemCode)?.minQty ?? 1;
	// Lock the round (shared) and then the line, in that order like addLine, before deciding. A
	// concurrent change to the same line waits, and the decision below then sees its result.
	await transaction([
		sql`select 1 from ${rounds} where id = ${line.roundId} for share`,
		sql`select 1 from ${orderLines} where id = ${lineId} and user_id = ${user.id} for update`,
		sql`
		with changed as (
			update ${orderLines} set qty = least(qty + ${delta}, ${MAX_QTY})
			where id = ${lineId} and user_id = ${user.id} and qty + ${delta} >= ${min}
			and ${roundIsOpen(line.roundId)}
			returning 1
		)
		delete from ${orderLines}
		where id = ${lineId} and user_id = ${user.id} and qty + ${delta} < ${min}
		and ${roundIsOpen(line.roundId)}
		and not exists (select 1 from changed)
	`
	]);
	refresh();
}

export async function setLineNote(lineId: string, note: string): Promise<void> {
	const user = await requireUser();
	const [line] = await db()
		.select({ roundId: orderLines.roundId })
		.from(orderLines)
		.where(and(eq(orderLines.id, lineId), eq(orderLines.userId, user.id)));
	if (!line) return;
	const clean = note.trim().slice(0, MAX_NOTE) || null;
	await db()
		.update(orderLines)
		.set({ note: clean })
		.where(and(eq(orderLines.id, lineId), eq(orderLines.userId, user.id), roundIsOpen(line.roundId)));
	refresh();
}
