import 'server-only';
import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleNeon, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { Pool } from 'pg';
import * as schema from './schema';

export type Db = NeonHttpDatabase<typeof schema>;

let instance: Db | undefined;
/** Runs raw statements in one transaction. Set up together with `instance`. */
let runTransaction: ((queries: { sql: string; params: unknown[] }[]) => Promise<void>) | undefined;

/** A local Postgres (e.g. Docker) cannot speak Neon's HTTP protocol, so use plain TCP for it. */
function isLocal(url: string): boolean {
	return /@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//.test(url);
}

/** Lazily created so `next build` does not need DATABASE_URL. */
export function db(): Db {
	if (!instance) {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL is not set');
		if (isLocal(url)) {
			// Same query builder API; only the transport differs. Used for local development only.
			const pool = new Pool({ connectionString: url, max: 5 });
			instance = drizzlePg(pool, { schema }) as unknown as Db;
			runTransaction = async (queries) => {
				const client = await pool.connect();
				try {
					await client.query('begin');
					for (const q of queries) await client.query(q.sql, q.params);
					await client.query('commit');
				} catch (e) {
					await client.query('rollback');
					throw e;
				} finally {
					client.release();
				}
			};
		} else {
			const client = neon(url);
			instance = drizzleNeon(client, { schema });
			runTransaction = async (queries) => {
				await client.transaction((txn) => queries.map((q) => txn.query(q.sql, q.params)));
			};
		}
	}
	return instance;
}

const dialect = new PgDialect();

/**
 * Runs the statements in order in one transaction (read committed: each statement sees what
 * earlier ones, and other committed transactions, wrote). Non-interactive: no reads in between,
 * so it works over Neon's HTTP driver. Use it when a row lock taken by one statement must be held
 * while later statements run.
 */
export async function transaction(queries: SQL[]): Promise<void> {
	db();
	await runTransaction!(queries.map((q) => dialect.sqlToQuery(q)));
}
