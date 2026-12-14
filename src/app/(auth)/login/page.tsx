import { AuthForm } from '@/components/AuthForm';
import { login } from '../actions';

export default function LoginPage() {
	return (
		<main className="flex flex-1 flex-col px-5 pb-10 pt-12">
			<h1 className="display text-[clamp(3.5rem,18vw,5rem)]">
				Thai
				<br />
				<span className="text-chilli">order</span>
			</h1>
			<p className="mb-8 mt-3 text-lg text-mute">One group order from Pie-Nong-Thai. Sign in to join.</p>
			<AuthForm action={login} mode="login" />
		</main>
	);
}
