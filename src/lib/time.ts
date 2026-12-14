import { restaurant } from '@/menu/pie-nong-thai';

/** The restaurant's time zone. ORDER_TZ exists only to test evening flows from another time zone locally. */
export const TZ = process.env.ORDER_TZ || 'Europe/Amsterdam';

/** Latest cut-off we allow: 30 minutes before the kitchen closes. */
export const LATEST_CUTOFF_MIN = restaurant.closesAt - 30;
/** A cut-off must be at least this far in the future. */
export const MIN_LEAD_MS = 5 * 60 * 1000;
const REOPEN_MS = 15 * 60 * 1000;

type Parts = { year: number; month: number; day: number; hour: number; minute: number };

function partsIn(date: Date, timeZone = TZ): Parts {
	const fmt = new Intl.DateTimeFormat('en-GB', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	});
	const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
	return {
		year: Number(p.year),
		month: Number(p.month),
		day: Number(p.day),
		hour: Number(p.hour),
		minute: Number(p.minute)
	};
}

/** Minutes after midnight in Amsterdam. */
export function minutesOfDay(date: Date): number {
	const p = partsIn(date);
	return p.hour * 60 + p.minute;
}

/** The instant at which it is `minutes` after midnight in Amsterdam, on the same Amsterdam day as `ref`. */
export function atAmsterdamMinutes(ref: Date, minutes: number): Date {
	const p = partsIn(ref);
	const guess = Date.UTC(p.year, p.month - 1, p.day, Math.floor(minutes / 60), minutes % 60);
	// Offset of Amsterdam from UTC at that moment (60 or 120 minutes).
	const g = partsIn(new Date(guess));
	const asUtc = Date.UTC(g.year, g.month - 1, g.day, g.hour, g.minute);
	return new Date(guess - (asUtc - guess));
}

/** Parses "HH:MM" as today in Amsterdam. Returns null for malformed input. */
export function parseCutoff(hhmm: string, now: Date): Date | null {
	const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
	if (!m) return null;
	const h = Number(m[1]);
	const min = Number(m[2]);
	if (h > 23 || min > 59) return null;
	return atAmsterdamMinutes(now, h * 60 + min);
}

export type CutoffCheck = { ok: true; cutoff: Date } | { ok: false; error: string };

export function validateCutoff(hhmm: string, now: Date): CutoffCheck {
	const cutoff = parseCutoff(hhmm, now);
	if (!cutoff) return { ok: false, error: 'Pick a time like 18:30.' };
	if (minutesOfDay(cutoff) > LATEST_CUTOFF_MIN) {
		return { ok: false, error: `Latest cut-off is ${formatMinutes(LATEST_CUTOFF_MIN)}. The kitchen closes at ${formatMinutes(restaurant.closesAt)}.` };
	}
	if (cutoff.getTime() <= now.getTime()) {
		return { ok: false, error: `${formatMinutes(minutesOfDay(cutoff))} has already passed. Pick a later time.` };
	}
	if (cutoff.getTime() < now.getTime() + MIN_LEAD_MS) {
		return { ok: false, error: 'Give people at least 5 minutes.' };
	}
	return { ok: true, cutoff };
}

/** True if a round can still be started today. */
export function canStartToday(now: Date): boolean {
	return minutesOfDay(now) + MIN_LEAD_MS / 60000 <= LATEST_CUTOFF_MIN;
}

/**
 * New cut-off when reopening a closed order: at least 15 minutes from now (or the current cut-off
 * if later), never past today's latest cut-off. Null when less than 5 minutes would be left.
 */
export function reopenCutoff(now: Date, current: Date): Date | null {
	const latest = atAmsterdamMinutes(now, LATEST_CUTOFF_MIN).getTime();
	if (latest - now.getTime() < MIN_LEAD_MS) return null;
	const wanted = Math.max(current.getTime(), now.getTime() + REOPEN_MS);
	return new Date(Math.min(wanted, latest));
}

/** Suggested cut-off as "HH:MM": 45 minutes from now rounded up to the quarter, capped at the latest cut-off. */
export function defaultCutoff(now: Date): string {
	const target = Math.ceil((minutesOfDay(now) + 45) / 15) * 15;
	return formatMinutes(Math.min(target, LATEST_CUTOFF_MIN));
}

export function formatMinutes(minutes: number): string {
	return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function formatTime(date: Date): string {
	return formatMinutes(minutesOfDay(date));
}

export function formatDay(date: Date): string {
	return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}
