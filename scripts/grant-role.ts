/**
 * Gives the console's database account what db/console-role.sql lists, no more and no less:
 *   BUSINESS_OWNER_URL=postgres://… bun scripts/grant-role.ts
 */
import postgres from 'postgres';

const address = process.env.BUSINESS_OWNER_URL;
if (!address) throw new Error('Set BUSINESS_OWNER_URL to the address of the database owner.');
const sql = postgres(address, { max: 1, prepare: false });
try {
	const grants = await Bun.file(new URL('../db/console-role.sql', import.meta.url)).text();
	await sql.begin((transaction) => transaction.unsafe(grants));
	console.log('Done.');
} finally {
	await sql.end();
}
