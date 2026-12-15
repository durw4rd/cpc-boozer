import 'server-only';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { and, eq, gt, sql } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from './db';
import { sessions, users } from './db/schema';

const SALT_ROUNDS = 12;
const SESSION_DAYS = 30;
export const SESSION_COOKIE = 'session';

export type SessionUser = { id: string; name: string };

/** 32 random bytes as hex: session ids and reset tokens. */
export function newToken(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Reset tokens are stored hashed, so a database leak doesn't hand out working links. */
export function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export const MIN_PASSWORD = 6;

export function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
	return bcrypt.compare(password, hash);
}

/** Creates a session row and sets the cookie. Server Actions / Route Handlers only. */
export async function startSession(userId: string): Promise<void> {
	const id = newToken();
	const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
	await db().insert(sessions).values({ id, userId, expiresAt });
	(await cookies()).set(SESSION_COOKIE, id, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: SESSION_DAYS * 24 * 60 * 60
	});
}

/** Deletes the session row and cookie. Server Actions / Route Handlers only. */
export async function endSession(): Promise<void> {
	const jar = await cookies();
	const token = jar.get(SESSION_COOKIE)?.value;
	if (token) await db().delete(sessions).where(eq(sessions.id, token));
	jar.delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Deduplicated per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
	const token = (await cookies()).get(SESSION_COOKIE)?.value;
	if (!token) return null;
	const [row] = await db()
		.select({ id: users.id, name: users.name })
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		// expires_at is a UTC timestamp without time zone (unchanged from the old app). Compare in the DB so
		// render code never reads the clock before io().
		.where(and(eq(sessions.id, token), gt(sessions.expiresAt, sql`(now() at time zone 'utc')`)))
		.limit(1);
	return row ?? null;
});

/** The signed-in user; redirects to /login otherwise. Call this in every page and Server Action. */
export async function requireUser(): Promise<SessionUser> {
	const user = await getUser();
	if (!user) redirect('/login');
	return user;
}
