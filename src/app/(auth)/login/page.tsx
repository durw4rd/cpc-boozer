import { asc, sql } from 'drizzle-orm';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { pickName } from '@/app/(auth)/actions';
import { Submit } from '@/components/client';
import { JoinForm } from '@/components/JoinForm';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';

export default function LoginPage() {
	return (
		<main className="flex flex-1 flex-col px-5 pb-10 pt-12">
			<h1 className="display text-[clamp(2.5rem,13.5vw,4rem)]">
				Pie-Nong-Thai
				<br />
				<span className="text-chilli">order</span>
			</h1>
			<p className="mb-8 mt-3 text-lg text-mute">Pad thai by committee.</p>
			<Suspense fallback={null}>
				<People />
			</Suspense>
		</main>
	);
}

async function People() {
	await connection();
	const people = await db()
		.select({ id: users.id, name: users.name })
		.from(users)
		.orderBy(asc(sql`lower(${users.name})`));
	return (
		<>
			{people.length > 0 && (
				<section className="mb-8">
					<h2 className="border-b-2 border-ink pb-1 text-sm font-bold uppercase tracking-widest">Who’s this?</h2>
					<ul className="mt-3 grid grid-cols-2 gap-2">
						{people.map((p) => (
							<li key={p.id}>
								<form action={pickName}>
									<input type="hidden" name="id" value={p.id} />
									<Submit className="flex h-14 w-full items-center justify-center truncate border-2 border-ink px-3 text-lg font-semibold active:bg-ink active:text-paper">
										{p.name}
									</Submit>
								</form>
							</li>
						))}
					</ul>
				</section>
			)}
			<JoinForm label={people.length > 0 ? 'Someone new' : 'Your name'} />
		</>
	);
}
