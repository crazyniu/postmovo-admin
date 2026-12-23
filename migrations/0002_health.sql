-- What the check that runs every five minutes found. The Worker makes this table itself too, see
-- src/lib/server/checks.ts, so the check never waits for a migration.
create table if not exists health (
  at integer not null,
  name text not null,
  ok integer not null,
  milliseconds integer not null,
  primary key (at, name)
) without rowid;
