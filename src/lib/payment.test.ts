import { describe, expect, it } from 'vitest';
import { epcPayload, formatIban, plainAmount } from './payment';

describe('payment', () => {
	it('formats the IBAN in groups of four', () => {
		expect(formatIban('NL45ABNA0132982773')).toBe('NL45 ABNA 0132 9827 73');
	});

	it('formats amounts the way the QR code wants them', () => {
		expect(plainAmount(5100)).toBe('51.00');
		expect(plainAmount(250)).toBe('2.50');
	});

	it('builds an EPC QR payload with the amount filled in', () => {
		expect(epcPayload(5150, 'Thai 15 Dec').split('\n')).toEqual([
			'BCD', '002', '1', 'SCT', 'ABNANL2A', 'PieNong Thai', 'NL45ABNA0132982773', 'EUR51.50', '', '', 'Thai 15 Dec'
		]);
		expect(epcPayload(1700)).toBe('BCD\n002\n1\nSCT\nABNANL2A\nPieNong Thai\nNL45ABNA0132982773\nEUR17.00');
	});
});
