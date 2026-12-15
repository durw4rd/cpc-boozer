'use server';

import { and, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { endSession, hashPassword, hashToken, MIN_PASSWORD, newToken, requireUser, startSession, verifyPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { passwordResets, sessions, users } from '@/lib/db/schema';
import type { FormState } from '../actions';

/** A reset link works once, for this long. */
const RESET_HOURS = 24;

function field(fd: FormData, name: string): string {
	const v = fd.get(name);
	return typeof v === 'string' ? v : '';
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
	const name = field(fd, 'name').trim();
	const password = field(fd, 'password');
	const [user] = await db().select().from(users).where(eq(users.name, name)).limit(1);
	if (!user || !(await verifyPassword(password, user.passwordHash))) {
		return { error: 'Wrong name or password.', values: { name } };
	}
	await startSession(user.id);
	redirect('/');
}

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
	const name = field(fd, 'name').trim();
	const password = field(fd, 'password');
	const values = { name };
	if (!name) return { error: 'Pick a name.' };
	if (name.length > 30) return { error: 'Keep the name under 30 characters.', values };
	if (password.length < MIN_PASSWORD) return { error: `Password needs at least ${MIN_PASSWORD} characters.`, values };

	let userId: string;
	try {
		const [row] = await db()
			.insert(users)
			.values({ name, passwordHash: await hashPassword(password) })
			.returning({ id: users.id });
		userId = row.id;
	} catch {
		return { error: 'That name is taken.', values };
	}
	await startSession(userId);
	redirect('/');
}

export async function logout(): Promise<void> {
	await endSession();
	redirect('/login');
}

// ── Passwords ──

export type ChangeState = { error?: string; ok?: boolean } | null;

export async function changePassword(_prev: ChangeState, fd: FormData): Promise<ChangeState> {
	const me = await requireUser();
	const current = field(fd, 'current');
	const next = field(fd, 'password');
	if (next.length < MIN_PASSWORD) return { error: `Needs at least ${MIN_PASSWORD} characters.` };
	const [user] = await db().select({ hash: users.passwordHash }).from(users).where(eq(users.id, me.id));
	if (!user || !(await verifyPassword(current, user.hash))) return { error: 'Current password is wrong.' };
	await db().update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, me.id));
	return { ok: true };
}

export type ResetLinkState = { error?: string; token?: string; name?: string } | null;

/** A signed-in person makes a one-time link for someone who forgot their password. */
export async function createResetLink(_prev: ResetLinkState, fd: FormData): Promise<ResetLinkState> {
	const me = await requireUser();
	const userId = field(fd, 'userId');
	if (!userId || userId === me.id) return { error: 'Pick someone.' };
	const [target] = await db().select({ id: users.id, name: users.name }).from(users).where(eq(users.id, userId));
	if (!target) return { error: 'Pick someone.' };

	const token = newToken();
	await db()
		.insert(passwordResets)
		.values({
			tokenHash: hashToken(token),
			userId: target.id,
			createdBy: me.id,
			expiresAt: sql`now() + make_interval(hours => ${RESET_HOURS})`
		});
	return { token, name: target.name };
}

/** Sets the new password, signs out everywhere else, and signs in here. */
export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
	const token = field(fd, 'token');
	const password = field(fd, 'password');
	if (password.length < MIN_PASSWORD) return { error: `Needs at least ${MIN_PASSWORD} characters.` };

	// Use the link up in one statement, so two tabs can't both use it.
	const [used] = await db()
		.update(passwordResets)
		.set({ usedAt: sql`now()` })
		.where(and(eq(passwordResets.tokenHash, hashToken(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, sql`now()`)))
		.returning({ userId: passwordResets.userId });
	if (!used) return { error: 'This link has expired or was already used. Ask for a new one.' };

	await db().update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, used.userId));
	await db().delete(sessions).where(eq(sessions.userId, used.userId));
	// Other unused links for the same person are now pointless.
	await db()
		.update(passwordResets)
		.set({ usedAt: sql`now()` })
		.where(and(eq(passwordResets.userId, used.userId), isNull(passwordResets.usedAt), ne(passwordResets.tokenHash, hashToken(token))));
	await startSession(used.userId);
	redirect('/');
}
