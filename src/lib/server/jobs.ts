import { words } from '#lib/format.ts';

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
export const jobName = (type: string): string =>
	JOBS[type] ?? words(type.replace(/^postmovo_/, ''));
