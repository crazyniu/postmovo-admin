import { env } from 'cloudflare:workers';

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

/** The period in the address, or the last 30 days. */
export function periodOf(url: URL): Period {
	const days = Number(url.searchParams.get('days'));
	return PERIODS.find((period) => period === days) ?? 30;
}

const dayFormat = () =>
	new Intl.DateTimeFormat('en-CA', {
		timeZone: env.TIME_ZONE,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	});

/** The last days as YYYY-MM-DD in the console's time zone, today last. */
export function daysOf(period: number, now = Date.now()): string[] {
	const today = dayFormat().format(now);
	const start = Date.parse(`${today}T00:00:00Z`);
	return Array.from({ length: period }, (_, index) =>
		new Date(start - (period - 1 - index) * 86_400_000).toISOString().slice(0, 10)
	);
}

/** One number for every day; days the database has no row for are zero. */
export function fillDays(days: string[], rows: { day: string; n: number }[]): number[] {
	const byDay = new Map(rows.map((row) => [row.day, row.n]));
	return days.map((day) => byDay.get(day) ?? 0);
}
