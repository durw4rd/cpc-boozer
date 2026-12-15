'use server';

import { eq, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { endSession, startSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import type { FormState } from '../actions';

const MAX_NAME = 30;

/** Tapped an existing name. */
export async function pickName(fd: FormData): Promise<void> {
	const id = fd.get('id');
	if (typeof id !== 'string' || !id) redirect('/login');
	const [user] = await db().select({ id: users.id }).from(users).where(eq(users.id, id)).limit(1);
	if (!user) redirect('/login');
	await startSession(user.id);
	redirect('/');
}

/** Typed a name: an existing one (any case) is that person, otherwise it's someone new. */
export async function joinAs(_prev: FormState, fd: FormData): Promise<FormState> {
	const raw = fd.get('name');
	const name = (typeof raw === 'string' ? raw : '').trim().replace(/\s+/g, ' ');
	if (!name) return { error: 'Type a name.' };
	if (name.length > MAX_NAME) return { error: `Keep it under ${MAX_NAME} characters.`, values: { name } };

	const byName = () =>
		db().select({ id: users.id }).from(users).where(sql`lower(${users.name}) = lower(${name})`).limit(1);
	let [user] = await byName();
	if (!user) {
		// Two people typing the same new name at once: the unique index lets one in, the other finds it.
		[user] = await db().insert(users).values({ name }).onConflictDoNothing().returning({ id: users.id });
		if (!user) [user] = await byName();
	}
	if (!user) return { error: 'That did not work. Try again.', values: { name } };
	await startSession(user.id);
	redirect('/');
}

export async function logout(): Promise<void> {
	await endSession();
	redirect('/login');
}
