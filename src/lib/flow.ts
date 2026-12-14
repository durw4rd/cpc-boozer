import type { RoundStatus } from './db/schema';

/** Status after applying the cut-off: an open round past its cut-off counts as locked. */
export function effectiveStatus(round: { status: RoundStatus; cutoffAt: Date }, now: Date): RoundStatus {
	if (round.status === 'open' && round.cutoffAt.getTime() <= now.getTime()) return 'locked';
	return round.status;
}

export type FlowInput = {
	round: { status: RoundStatus; cutoffAt: Date; callerId: string | null } | null;
	me: { id: string; participation: 'in' | 'out' | null; lineCount: number };
	now: Date;
};

export type Step =
	| { kind: 'start' }
	| { kind: 'join' }
	| { kind: 'pick' }
	| { kind: 'waiting' }
	| { kind: 'out' }
	| { kind: 'locked'; role: 'caller' | 'unclaimed' | 'watcher' }
	| { kind: 'called' };

/** The one thing this user should see next. */
export function nextStep({ round, me, now }: FlowInput): Step {
	if (!round || round.status === 'cancelled') return { kind: 'start' };
	const status = effectiveStatus(round, now);

	if (status === 'called') return { kind: 'called' };
	if (status === 'locked') {
		if (round.callerId === null) return { kind: 'locked', role: 'unclaimed' };
		return { kind: 'locked', role: round.callerId === me.id ? 'caller' : 'watcher' };
	}

	// open
	if (me.participation === null) return { kind: 'join' };
	if (me.participation === 'out') return { kind: 'out' };
	return me.lineCount === 0 ? { kind: 'pick' } : { kind: 'waiting' };
}

/** Which of the three steps in the header is current (1 in?, 2 food, 3 order). */
export function stepNumber(step: Step): 0 | 1 | 2 | 3 {
	switch (step.kind) {
		case 'start':
			return 0;
		case 'join':
		case 'out':
			return 1;
		case 'pick':
			return 2;
		default:
			return 3;
	}
}
