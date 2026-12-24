import type { Admin, Session } from '#lib/server/session.ts';

declare global {
	namespace App {
		interface Locals {
			admin: Admin | null;
			session: Session | null;
		}
		interface Error {
			message: string;
			id?: string;
		}
	}
}

declare module 'cloudflare:workers' {
	namespace Cloudflare {
		interface Env {
			STORE: D1Database;
			BUSINESS: Hyperdrive;
			/** 32 random bytes in base64. Encrypts the authenticator secrets in STORE. */
			CONSOLE_KEY: string;
			/** The first admin, read once while STORE has none. See scripts/first-admin.ts. */
			FIRST_ADMIN?: string;
			TIME_ZONE: string;
			WATCHED: string;
			/** When new accounts stopped getting the Free plan. Empty while they still do. */
			FREE_PLAN_ENDS: string;
		}
	}
}

export {};
