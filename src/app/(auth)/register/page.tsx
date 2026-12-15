import { AuthForm } from '@/components/AuthForm';
import { register } from '../actions';

export default function RegisterPage() {
	return (
		<main className="flex flex-1 flex-col px-5 pb-10 pt-12">
			<h1 className="display text-[clamp(3.5rem,18vw,5rem)]">
				New
				<br />
				<span className="text-chilli">here</span>
			</h1>
			<div className="mb-8" />
			<AuthForm action={register} mode="register" />
		</main>
	);
}
