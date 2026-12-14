// One-off: drop the old SvelteKit tables (venues, events, attendance, venue votes, food orders).
// Keeps users and sessions, so existing accounts still sign in.
//
//   node scripts/drop-legacy-tables.mjs          # dry run: shows the target DB and what exists
//   node scripts/drop-legacy-tables.mjs --yes    # drops them
//
// Reads DATABASE_URL from the environment, then .env.local, then .env (same as drizzle.config.ts).
// Run it before `npm run db:push`, so push only has tables to create and asks no rename questions.
import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';
import pg from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });

const TABLES = ['food_orders', 'venue_menu_items', 'venue_votes', 'attendance', 'events', 'venues'];

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL is not set.');
	process.exit(1);
}

const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
let run, close;
if (local) {
	const pool = new pg.Pool({ connectionString: url });
	run = async (text) => (await pool.query(text)).rows;
	close = () => pool.end();
} else {
	const sql = neon(url);
	run = (text) => sql.query(text);
	close = async () => {};
}

const host = new URL(url).host;
const existing = (
	await run(
		`select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
		 where n.nspname = 'public' and c.relkind = 'r' and c.relname in (${TABLES.map((t) => `'${t}'`).join(',')})`
	)
).map((r) => r.name);

console.log(`Database: ${host}`);
if (existing.length === 0) {
	console.log('No legacy tables found. Nothing to do.');
	await close();
	process.exit(0);
}
console.log(`Legacy tables present: ${existing.join(', ')}`);

if (!process.argv.includes('--yes')) {
	console.log('Dry run. Re-run with --yes to drop them.');
	await close();
	process.exit(0);
}

await run(`drop table if exists ${TABLES.join(', ')} cascade`);
console.log(`Dropped: ${existing.join(', ')}`);
await close();
