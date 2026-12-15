import { ne } from 'drizzle-orm';
import { Suspense } from 'react';
import { ChangePasswordForm, ResetLinkForm } from '@/components/PasswordForms';
import { ButtonLink, Screen, Section, Title } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';

export default function AccountPage() {
	return (
		<Suspense fallback={<main className="flex-1" />}>
			<Account />
		</Suspense>
	);
}

async function Account() {
	const me = await requireUser();
	const others = await db().select({ id: users.id, name: users.name }).from(users).where(ne(users.id, me.id)).orderBy(users.name);
	return (
		<Screen>
			<Title>{me.name}</Title>
			<Section label="Someone forgot their password">
				<ResetLinkForm people={others} />
			</Section>
			<Section label="Your password">
				<ChangePasswordForm />
			</Section>
			<div className="mt-8">
				<ButtonLink href="/" variant="secondary">
					← Back
				</ButtonLink>
			</div>
		</Screen>
	);
}
