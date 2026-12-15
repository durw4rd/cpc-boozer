import { restaurant } from '@/menu/pie-nong-thai';

/** "NL45 ABNA 0132 9827 73" */
export function formatIban(iban: string): string {
	return iban.replace(/(.{4})/g, '$1 ').trim();
}

/** "51.00", the amount format of the EPC QR code. */
export function plainAmount(cents: number): string {
	return (cents / 100).toFixed(2);
}

/**
 * EPC (SEPA credit transfer) QR payload: the same code that is printed on the menu, with the
 * amount filled in. Banking apps that scan it prefill name, IBAN and amount.
 */
export function epcPayload(cents: number, remittance = ''): string {
	const { name, iban, bic } = restaurant.bank;
	const fields = ['BCD', '002', '1', 'SCT', bic, name, iban, `EUR${plainAmount(cents)}`, '', '', remittance.slice(0, 140)];
	// The spec wants nothing after the last filled-in field.
	while (fields.at(-1) === '') fields.pop();
	return fields.join('\n');
}
