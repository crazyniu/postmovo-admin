-- The console's own data. Times are milliseconds since 1970.

create table admin (
  id text primary key,
  email text not null unique collate nocase,
  name text not null default '',
  password_hash text not null,
  -- Encrypted with the Worker secret CONSOLE_KEY.
  totp_secret text,
  -- The last 30-second step a code was used for, so no code works twice.
  totp_last_step integer not null default 0,
  created_at integer not null,
  updated_at integer not null
);

create table passkey (
  id text primary key,
  admin_id text not null references admin (id) on delete cascade,
  name text not null,
  public_key text not null,
  counter integer not null default 0,
  transports text not null default '[]',
  created_at integer not null,
  last_used_at integer
);

create table recovery_code (
  hash text primary key,
  admin_id text not null references admin (id) on delete cascade,
  used_at integer
);

create table session (
  id text primary key, -- SHA-256 of the cookie
  admin_id text not null references admin (id) on delete cascade,
  created_at integer not null,
  last_seen_at integer not null,
  expires_at integer not null,
  -- When the person last proved who they are; security changes ask again after a while.
  confirmed_at integer not null,
  user_agent text not null default '',
  ip text not null default '',
  country text not null default ''
);
create index session_admin on session (admin_id);

-- A sign-in or passkey registration that has begun and not finished.
create table ceremony (
  id text primary key, -- SHA-256 of the cookie
  kind text not null,
  admin_id text,
  challenge text not null default '',
  tries integer not null default 0,
  expires_at integer not null
);

create table attempt (
  key text primary key,
  count integer not null,
  resets_at integer not null
);

-- What was done in this console. Rows are only ever added.
create table event (
  id integer primary key autoincrement,
  at integer not null,
  admin_id text,
  admin_email text not null default '',
  action text not null,
  target text not null default '',
  target_id text not null default '',
  detail text not null default '',
  ip text not null default '',
  country text not null default ''
);
create index event_at on event (at desc);
