export function euro(cents: number): string {
	const sign = cents < 0 ? '−' : '';
	return `${sign}€${(Math.abs(cents) / 100).toFixed(2)}`;
}
