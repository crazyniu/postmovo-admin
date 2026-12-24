-- The console's account in the business database. It reads the columns the pages show and
-- nothing else: no password hashes, no tokens, no post texts, no messages. It changes four
-- things: an organization's plan, whether an account is disabled, whether the app shall delete
-- it, and whether a sign-in session is still valid.
--
-- Run it with scripts/grant-role.ts after a change. It can run again at any time.

revoke all on all tables in schema public from postmovo_console;
grant usage on schema public to postmovo_console;

grant select (id, email, username, display_name, avatar_url, is_admin, totp_enabled_at, passkey_enabled_at,
  email_verified_at, created_at, disabled_at, deletion_requested_at, deletion_refusal) on users to postmovo_console;
grant update (disabled_at, deletion_requested_at, deletion_refusal) on users to postmovo_console;
grant select (user_id, provider_id, last_login_at) on user_identities to postmovo_console;
grant select on user_sign_ups to postmovo_console;
grant select (id, user_id, user_agent, ip_address, expires_at, last_used_at, revoked_at, created_at)
  on user_sessions to postmovo_console;
grant update (revoked_at) on user_sessions to postmovo_console;

grant select (id, name, created_by, created_at) on organizations to postmovo_console;
grant select on organization_members to postmovo_console;
grant select (id, organization_id, name, timezone, created_at) on workspaces to postmovo_console;
grant select on workspace_members to postmovo_console;

grant select on organization_plans to postmovo_console;
grant insert (organization_id, plan, channels, billing_cycle, trial_started_at, trial_ends_at, updated_at),
  update (plan, channels, billing_cycle, trial_started_at, trial_ends_at, updated_at)
  on organization_plans to postmovo_console;

grant select (id, workspace_id, platform, account_username, account_avatar_url, token_expires_at, preflight_failure,
  is_active, error_message, created_at) on social_accounts to postmovo_console;
grant select (id, workspace_id, created_by, status, creation_source, content_profile, scheduled_at, actual_run_at,
  created_at, updated_at) on publications to postmovo_console;
grant select (id, publication_id, social_account_id, platform, output_profile, status, external_url, error_message,
  error_kind, error_code, error_http_status, error_retryable, error_retry_at, created_at, updated_at, published_at)
  on renditions to postmovo_console;

grant select (id, type, status, run_at, attempts, max_attempts, last_error, locked_at, created_at)
  on jobs to postmovo_console;
grant select on schema_versions to postmovo_console;
