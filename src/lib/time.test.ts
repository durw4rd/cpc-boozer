import { describe, expect, it } from 'vitest';
import { canStartToday, defaultCutoff, formatTime, parseCutoff, validateCutoff } from './time';

describe('Amsterdam times', () => {
	it('parses a cut-off in winter (UTC+1) and summer (UTC+2)', () => {
		expect(parseCutoff('18:30', new Date('2026-12-14T15:00:00Z'))?.toISOString()).toBe('2026-12-14T17:30:00.000Z');
		expect(parseCutoff('18:30', new Date('2026-07-01T15:00:00Z'))?.toISOString()).toBe('2026-07-01T16:30:00.000Z');
		expect(formatTime(new Date('2026-12-14T17:30:00Z'))).toBe('18:30');
	});

	it('uses the Amsterdam date, not the UTC date, just after midnight', () => {
		// 00:30 on 15 Dec in Amsterdam is still 14 Dec in UTC.
		expect(parseCutoff('18:00', new Date('2026-12-14T23:30:00Z'))?.toISOString()).toBe('2026-12-15T17:00:00.000Z');
	});

	it('rejects bad input, past times and times after 21:00', () => {
		const now = new Date('2026-12-14T17:00:00Z'); // 18:00 local
		expect(validateCutoff('half six', now).ok).toBe(false);
		expect(validateCutoff('25:00', now).ok).toBe(false);
		expect(validateCutoff('17:30', now)).toEqual({ ok: false, error: '17:30 has already passed. Pick a later time.' });
		expect(validateCutoff('18:03', now).ok).toBe(false);
		expect(validateCutoff('21:15', now).ok).toBe(false);
		expect(validateCutoff('21:00', now).ok).toBe(true);
		expect(validateCutoff('18:45', now)).toEqual({ ok: true, cutoff: new Date('2026-12-14T17:45:00Z') });
	});

	it('suggests now + 45 minutes rounded up to the quarter, capped at 21:00', () => {
		expect(defaultCutoff(new Date('2026-12-14T17:05:00Z'))).toBe('19:00'); // 18:05 + 45 = 18:50 → 19:00
		expect(defaultCutoff(new Date('2026-12-14T19:40:00Z'))).toBe('21:00'); // 20:40 + 45 → cap
	});

	it('stops new rounds when there is no room left before 21:00', () => {
		expect(canStartToday(new Date('2026-12-14T19:50:00Z'))).toBe(true); // 20:50
		expect(canStartToday(new Date('2026-12-14T19:58:00Z'))).toBe(false); // 20:58
	});
});
