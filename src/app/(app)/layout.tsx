import Link from 'next/link';
import { Suspense } from 'react';
import { logout } from '@/app/(auth)/actions';
import { getUser } from '@/lib/auth';

async function Who() {
	const user = await getUser();
	if (!user) return null;
	return (
		<form action={logout} className="flex items-center gap-2 text-sm">
			<span className="font-semibold">{user.name}</span>
			<button type="submit" className="min-h-10 px-1 text-mute underline underline-offset-4">
				Not you?
			</button>
		</form>
	);
}

export default function AppLayout({ children }: LayoutProps<'/'>) {
	return (
		<>
			<div className="flex h-12 items-center justify-between px-5">
				<Link href="/" className="display text-xl">
					Pie-Nong-Thai <span className="text-chilli">order</span>
				</Link>
				<Suspense fallback={null}>
					<Who />
				</Suspense>
			</div>
			{children}
		</>
	);
}
