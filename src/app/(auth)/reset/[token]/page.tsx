import Link from 'next/link';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { Suspense } from 'react';
import { ResetForm } from '@/components/PasswordForms';
import { btn } from '@/components/ui';
import { hashToken } from '@/lib/auth';
import { db } from '@/lib/db';
import { passwordResets, users } from '@/lib/db/schema';

export default function ResetPage({ params }: PageProps<'/reset/[token]'>) {
	return (
		<main className="flex flex-1 flex-col px-5 pb-10 pt-12">
			<h1 className="display text-[clamp(3.5rem,18vw,5rem)]">
				New
				<br />
				<span className="text-chilli">password</span>
			</h1>
			<Suspense fallback={null}>
				<Reset params={params} />
			</Suspense>
		</main>
	);
}

async function Reset({ params }: { params: PageProps<'/reset/[token]'>['params'] }) {
	const { token } = await params;
	const [link] = await db()
		.select({ name: users.name })
		.from(passwordResets)
		.innerJoin(users, eq(passwordResets.userId, users.id))
		.where(and(eq(passwordResets.tokenHash, hashToken(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, sql`now()`)))
		.limit(1);

	if (!link) {
		return (
			<>
				<p className="mb-8 mt-3 text-lg">This link has expired or was already used. Ask for a new one.</p>
				<Link href="/login" className={btn.secondary}>
					Back to sign in
				</Link>
			</>
		);
	}
	return (
		<>
			<p className="mb-8 mt-3 text-lg">
				For <strong>{link.name}</strong>.
			</p>
			<ResetForm token={token} name={link.name} />
		</>
	);
}
