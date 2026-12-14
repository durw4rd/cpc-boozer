import { sql } from 'drizzle-orm';
import {
	check,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

// ── Accounts (unchanged from the SvelteKit app, so existing logins keep working) ──

export const users = pgTable('users', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const sessions = pgTable('sessions', {
	id: text('id').primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at').notNull()
});

// ── Ordering ──

export const ROUND_STATUSES = ['open', 'locked', 'called', 'cancelled'] as const;
export type RoundStatus = (typeof ROUND_STATUSES)[number];
export const FULFILMENTS = ['delivery', 'pickup'] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

export const rounds = pgTable(
	'rounds',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => users.id),
		cutoffAt: timestamp('cutoff_at', { withTimezone: true }).notNull(),
		status: text('status').$type<RoundStatus>().notNull().default('open'),
		fulfilment: text('fulfilment').$type<Fulfilment>().notNull().default('delivery'),
		callerId: uuid('caller_id').references(() => users.id),
		lockedAt: timestamp('locked_at', { withTimezone: true }),
		calledAt: timestamp('called_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		check('rounds_status_check', sql`${t.status} in ('open','locked','called','cancelled')`),
		check('rounds_fulfilment_check', sql`${t.fulfilment} in ('delivery','pickup')`),
		// At most one round can be open or locked at any time.
		uniqueIndex('rounds_one_active')
			.on(sql`(true)`)
			.where(sql`status in ('open','locked')`),
		index('rounds_created_at_idx').on(t.createdAt)
	]
);

export const participants = pgTable(
	'participants',
	{
		roundId: uuid('round_id')
			.notNull()
			.references(() => rounds.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		status: text('status').$type<'in' | 'out'>().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		unique('participants_round_user').on(t.roundId, t.userId),
		check('participants_status_check', sql`${t.status} in ('in','out')`)
	]
);

export const orderLines = pgTable(
	'order_lines',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		roundId: uuid('round_id')
			.notNull()
			.references(() => rounds.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		itemCode: text('item_code').notNull(),
		qty: integer('qty').notNull(),
		unitCents: integer('unit_cents').notNull(),
		note: text('note'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		check('order_lines_qty_check', sql`${t.qty} between 1 and 20`),
		index('order_lines_round_idx').on(t.roundId)
	]
);

export type User = typeof users.$inferSelect;
export type Round = typeof rounds.$inferSelect;
export type Participant = typeof participants.$inferSelect;
export type OrderLine = typeof orderLines.$inferSelect;
