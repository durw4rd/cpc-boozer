import { describe, expect, it } from 'vitest';
import { effectiveStatus, nextStep, stepNumber, type FlowInput } from './flow';

const now = new Date('2026-12-14T17:00:00Z');
const later = new Date('2026-12-14T18:00:00Z');
const earlier = new Date('2026-12-14T16:00:00Z');

function input(round: FlowInput['round'], participation: 'in' | 'out' | null = null, lineCount = 0): FlowInput {
	return { round, me: { id: 'me', participation, lineCount }, now };
}
const open = { status: 'open' as const, cutoffAt: later, callerId: null };

describe('nextStep', () => {
	it('asks to start when there is no round, or the last one was cancelled', () => {
		expect(nextStep(input(null))).toEqual({ kind: 'start' });
		expect(nextStep(input({ ...open, status: 'cancelled' }))).toEqual({ kind: 'start' });
	});

	it('walks an open round: join, pick, waiting, out', () => {
		expect(nextStep(input(open))).toEqual({ kind: 'join' });
		expect(nextStep(input(open, 'in', 0))).toEqual({ kind: 'pick' });
		expect(nextStep(input(open, 'in', 2))).toEqual({ kind: 'waiting' });
		expect(nextStep(input(open, 'out'))).toEqual({ kind: 'out' });
	});

	it('treats an open round past its cut-off as locked, with nobody calling yet', () => {
		expect(nextStep(input({ ...open, cutoffAt: earlier }, 'in', 1))).toEqual({ kind: 'locked', role: 'unclaimed' });
		expect(nextStep(input({ ...open, cutoffAt: now }, null))).toEqual({ kind: 'locked', role: 'unclaimed' });
	});

	it('tells the caller apart from everyone else once locked', () => {
		const locked = { status: 'locked' as const, cutoffAt: later, callerId: 'me' };
		expect(nextStep(input(locked, 'in', 1))).toEqual({ kind: 'locked', role: 'caller' });
		expect(nextStep(input({ ...locked, callerId: 'someone' }, 'in', 1))).toEqual({ kind: 'locked', role: 'watcher' });
	});

	it('shows the final overview once called in', () => {
		expect(nextStep(input({ status: 'called', cutoffAt: earlier, callerId: 'x' }, 'out'))).toEqual({ kind: 'called' });
	});

	it('maps steps to the 01/02/03 header', () => {
		expect(stepNumber({ kind: 'start' })).toBe(0);
		expect(stepNumber({ kind: 'join' })).toBe(1);
		expect(stepNumber({ kind: 'pick' })).toBe(2);
		expect(stepNumber({ kind: 'waiting' })).toBe(3);
		expect(stepNumber({ kind: 'locked', role: 'caller' })).toBe(3);
	});
});

describe('effectiveStatus', () => {
	it('only changes open rounds', () => {
		expect(effectiveStatus({ status: 'open', cutoffAt: earlier }, now)).toBe('locked');
		expect(effectiveStatus({ status: 'open', cutoffAt: later }, now)).toBe('open');
		expect(effectiveStatus({ status: 'called', cutoffAt: earlier }, now)).toBe('called');
	});
});
