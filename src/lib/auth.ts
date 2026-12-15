import 'server-only';
import { and, eq, gt, sql } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from './db';
import { sessions, users } from './db/schema';

/** About as long as browsers keep a cookie: you pick your name once per device. */
const SESSION_DAYS = 400;
export const SESSION_COOKIE = 'session';

export type SessionUser = { id: string; name: string };

/** 32 random bytes as hex. */
function newToken(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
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

/** The person this device belongs to, or null. Deduplicated per request. */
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

/** The person this device belongs to; redirects to /login (pick your name) otherwise. Call this in every page and Server Action. */
export async function requireUser(): Promise<SessionUser> {
	const user = await getUser();
	if (!user) redirect('/login');
	return user;
}
