create table if not exists users (
  id text primary key,
  created_at timestamptz not null default now()
);

create table if not exists default_preferences (
  notification_type text not null,
  channel text not null,
  enabled boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (notification_type, channel)
);

create table if not exists user_preference_overrides (
  user_id text not null references users(id) on delete cascade,
  notification_type text not null,
  channel text not null,
  enabled boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, notification_type, channel)
);

create table if not exists user_quiet_hours (
  user_id text primary key references users(id) on delete cascade,
  enabled boolean not null,
  start_local time not null,
  end_local time not null,
  timezone text not null,
  applies_to text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists global_policies (
  id text primary key,
  notification_type text null,
  channel text null,
  region text null,
  action text not null,
  reason text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
