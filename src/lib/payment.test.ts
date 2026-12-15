import { describe, expect, it } from 'vitest';
import { formatIban, pasteAmount } from './payment';

describe('payment', () => {
	it('formats the IBAN in groups of four', () => {
		expect(formatIban('NL45ABNA0132982773')).toBe('NL45 ABNA 0132 9827 73');
	});

	it('formats amounts for pasting into a Dutch banking app', () => {
		expect(pasteAmount(5100)).toBe('51,00');
		expect(pasteAmount(250)).toBe('2,50');
	});
});
