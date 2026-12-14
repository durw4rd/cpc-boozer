import 'server-only';
import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleNeon, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Db = NeonHttpDatabase<typeof schema>;

let instance: Db | undefined;

/** A local Postgres (e.g. Docker) cannot speak Neon's HTTP protocol, so use plain TCP for it. */
function isLocal(url: string): boolean {
	return /@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//.test(url);
}

/** Lazily created so `next build` does not need DATABASE_URL. */
export function db(): Db {
	if (!instance) {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL is not set');
		instance = isLocal(url)
			? // Same query builder API; only the transport differs. Used for local development only.
				(drizzlePg(new Pool({ connectionString: url, max: 5 }), { schema }) as unknown as Db)
			: drizzleNeon(neon(url), { schema });
	}
	return instance;
}
