import { env } from 'cloudflare:workers';
import type { Sql } from 'postgres';

export type Business = Sql;

/**
 * A connection to the business database for one request. Hyperdrive keeps the real connections, so
 * opening one here is cheap and nothing has to close it.
 */
export async function business(): Promise<Business> {
	// Loaded here because the build reads every page in Node, which has no Cloudflare sockets.
	const { default: postgres } = await import('postgres');
	return postgres(env.BUSINESS.connectionString, {
		max: 5,
		fetch_types: false,
		connection: { application_name: 'postmovo-admin' }
	});
}
