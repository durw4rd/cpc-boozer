/** "NL45 ABNA 0132 9827 73" */
export function formatIban(iban: string): string {
	return iban.replace(/(.{4})/g, '$1 ').trim();
}

/** "51,00": the amount as Dutch banking apps take it when pasted (decimal comma, no € sign). */
export function pasteAmount(cents: number): string {
	return (cents / 100).toFixed(2).replace('.', ',');
}
