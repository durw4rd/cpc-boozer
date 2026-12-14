'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { endSession, hashPassword, startSession, verifyPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import type { FormState } from '../actions';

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
	if (password.length < 6) return { error: 'Password needs at least 6 characters.', values };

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
