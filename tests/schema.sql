-- The part of the business database the console reads, for tests and local work.
-- The app's migrations own the real tables; see db/console-role.sql for what the console may use.
create extension if not exists citext;
create table users (id text primary key, email citext not null, username citext, display_name text not null default '',
  avatar_url text not null default '', password_hash text, is_admin boolean not null default false,
  totp_enabled_at timestamptz, passkey_enabled_at timestamptz, email_verified_at timestamptz, created_at timestamptz not null default now(),
  disabled_at timestamptz, deletion_requested_at timestamptz, deletion_refusal text not null default '');
create table user_identities (id text primary key, user_id text not null, provider_id text not null default 'google', last_login_at timestamptz);
create table user_sign_ups (user_id text primary key, surface text not null, method text not null, source text, medium text not null default '',
  campaign text not null default '', landing_page text not null default '', country text not null default '', created_at timestamptz not null default now());
create table user_sessions (id text primary key, user_id text not null, user_agent text not null default '', ip_address text not null default '',
  expires_at timestamptz not null, last_used_at timestamptz, revoked_at timestamptz, created_at timestamptz not null default now());
create table organizations (id text primary key, name text not null, created_by text, created_at timestamptz not null default now());
create table organization_members (organization_id text not null, user_id text not null, role text not null, created_at timestamptz not null default now());
create table organization_plans (organization_id text primary key, plan text not null, channels integer not null default 0,
  billing_cycle text not null default 'monthly', trial_started_at timestamptz, trial_ends_at timestamptz, updated_at timestamptz not null default now(),
  card_trial_ends_at timestamptz, billing_email text not null default '', paddle_customer_id text not null default '', paddle_subscription_id text not null default '',
  subscription_store text not null default '', store_subscription_id text not null default '',
  subscription_status text not null default '', subscription_updated_at timestamptz, renews_at timestamptz, ends_at timestamptz);
create table workspaces (id text primary key, organization_id text, name text not null, timezone text not null default 'UTC', created_at timestamptz not null default now());
create table workspace_members (workspace_id text not null, user_id text not null, role text not null, status text not null default 'active',
  created_at timestamptz not null default now(), updated_at timestamptz, deactivated_at timestamptz);
create table social_accounts (id text primary key, workspace_id text not null, platform text not null, account_username text not null default '',
  account_avatar_url text, access_token_encrypted bytea, token_expires_at timestamptz, preflight_failure text not null default '', is_active boolean not null default true,
  error_message text, created_at timestamptz not null default now());
create table publications (id text primary key, workspace_id text not null, created_by text not null, status text not null, creation_source text not null default 'web',
  content_profile text not null default 'short_text', source_content text not null default '', scheduled_at timestamptz, actual_run_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table renditions (id text primary key, publication_id text not null, social_account_id text not null, platform text not null,
  output_profile text not null default '', status text not null, external_url text, error_message text, error_kind text not null default '',
  error_code text not null default '', error_http_status bigint not null default 0, error_retryable boolean not null default false, error_retry_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), published_at timestamptz);
create table jobs (id text primary key, type text not null, status text not null, run_at timestamptz not null default now(), attempts bigint not null default 0,
  max_attempts bigint not null default 5, last_error text not null default '', locked_at timestamptz, created_at timestamptz not null default now());
create table schema_versions (version bigint primary key, name text not null, applied_at timestamptz not null default now());
