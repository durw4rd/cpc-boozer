import Link from 'next/link';
import { btn } from '@/components/ui';

export default function ForgotPage() {
	return (
		<main className="flex flex-1 flex-col px-5 pb-10 pt-12">
			<h1 className="display text-[clamp(3.5rem,18vw,5rem)]">
				Forgot
				<br />
				<span className="text-chilli">it?</span>
			</h1>
			<p className="mb-8 mt-3 text-lg">
				Ask anyone who&apos;s signed in. They tap their name at the top and make you a reset link.
			</p>
			<Link href="/login" className={btn.secondary}>
				Back to sign in
			</Link>
		</main>
	);
}
