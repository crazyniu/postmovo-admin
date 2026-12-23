import { getContext, setContext } from 'svelte';

const whole = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const dollars = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	maximumFractionDigits: 0
});
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'long' });

export const number = (value: number): string => whole.format(value);
export const short = (value: number): string =>
	value < 10_000 ? whole.format(value) : compact.format(value);
export const money = (value: number): string => dollars.format(value);

/** A share as a percentage; it never rounds a fault away to 100% or a success to 0%. */
export function percent(part: number, all: number): string {
	if (all === 0) return 'None yet';
	const share = (part / all) * 100;
	if (share === 100 || share === 0) return `${share}%`;
	return `${Math.min(99.9, Math.max(0.1, share)).toFixed(share > 99 || share < 1 ? 1 : 0)}%`;
}

export function bytes(value: number): string {
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	let unit = 0;
	while (value >= 1000 && unit < units.length - 1) {
		value /= 1000;
		unit += 1;
	}
	return `${value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

export function ago(value: Date | string | number, now = Date.now()): string {
	const seconds = (new Date(value).getTime() - now) / 1000;
	const steps: [Intl.RelativeTimeFormatUnit, number][] = [
		['year', 31_536_000],
		['month', 2_592_000],
		['week', 604_800],
		['day', 86_400],
		['hour', 3600],
		['minute', 60]
	];
	for (const [unit, size] of steps) {
		if (Math.abs(seconds) >= size) return relative.format(Math.trunc(seconds / size), unit);
	}
	return 'just now';
}

export interface Clock {
	/** 23 Dec 2026 */
	day(value: Date | string | number): string;
	/** 23 Dec, 20:43 */
	moment(value: Date | string | number): string;
}

const CLOCK = Symbol('clock');

/** Every date is written in the console's time zone, on the server and in the browser alike. */
export function provideClock(timeZone: string): Clock {
	const day = new Intl.DateTimeFormat('en-GB', {
		timeZone,
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
	const moment = new Intl.DateTimeFormat('en-GB', {
		timeZone,
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});
	return setContext<Clock>(CLOCK, {
		day: (value) => day.format(new Date(value)),
		moment: (value) => moment.format(new Date(value))
	});
}

export const useClock = (): Clock => getContext<Clock>(CLOCK);

/** 2026-12-23 as 23 Dec */
export const dayLabel = (day: string): string =>
	new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(
		new Date(`${day}T00:00:00Z`)
	);

/** "refresh_token" as "Refresh token" */
const JOBS: Record<string, string> = {
	analytics_account_sync: 'Read account numbers',
	analytics_rendition_sync: 'Read post numbers',
	analytics_sweep: 'Plan reading numbers',
	billing_paddle_webhook: 'Take a notice from Paddle',
	bot_ingress: 'Take a message to a bot',
	engagement_account_sync: 'Read an account’s comments',
	engagement_action: 'Answer a comment',
	engagement_sweep: 'Plan reading comments',
	engagement_sync: 'Read comments',
	media_analyze: 'Check a media file',
	media_cleanup: 'Clean up media',
	media_upload_verify: 'Verify an upload',
	message_send: 'Send a message',
	messages_sync: 'Read messages',
	messaging_sweep: 'Plan reading messages',
	notification_email: 'Send an email',
	postmovo_feed_refresh: 'Read a feed',
	postmovo_post_delete: 'Delete a post at a network',
	postmovo_webhook_delivery: 'Call a customer’s webhook',
	publish_post: 'Publish a post',
	publish_publication: 'Publish a post',
	queue_reminder_sweep: 'Remind about an empty queue',
	refresh_token: 'Renew a channel’s sign-in',
	scheduled_account_preflight: 'Check a channel before a post',
	storage_delete: 'Delete a stored file',
	youtube_profile_account: 'Read a YouTube profile',
	youtube_profile_sweep: 'Plan reading YouTube profiles'
};
/** What a background job does, in plain words. */
export const jobName = (type: string): string => JOBS[type] ?? words(type);

export const words = (name: string): string => {
	const text = name.replace(/^postmovo_/, '').replaceAll('_', ' ');
	return text.charAt(0).toUpperCase() + text.slice(1);
};

/** "Chrome on macOS" */
export function device(userAgent: string): string {
	const browser =
		[
			['Edg/', 'Edge'],
			['OPR/', 'Opera'],
			['Firefox/', 'Firefox'],
			['Chrome/', 'Chrome'],
			['Safari/', 'Safari']
		].find(([mark]) => userAgent.includes(mark!))?.[1] ?? 'Unknown browser';
	const system =
		[
			['iPhone', 'iPhone'],
			['iPad', 'iPad'],
			['Android', 'Android'],
			['Mac OS X', 'macOS'],
			['Windows', 'Windows'],
			['Linux', 'Linux']
		].find(([mark]) => userAgent.includes(mark!))?.[1] ?? '';
	return system ? `${browser} on ${system}` : browser;
}
