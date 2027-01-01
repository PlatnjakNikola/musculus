-- Made-up people in a made-up Supabase, for trying out the backup. Supabase's two account tables have more columns than
-- this; what matters here is that they have generated ones, which a copy must leave to the database.
create table auth.users (
  instance_id uuid, id uuid primary key, aud varchar(255), role varchar(255), email varchar(255), encrypted_password varchar(255),
  email_confirmed_at timestamptz, phone_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb not null default '{}', created_at timestamptz default now(),
  confirmed_at timestamptz generated always as (least(email_confirmed_at, phone_confirmed_at)) stored
);
create table auth.identities (
  id uuid primary key default gen_random_uuid(), provider_id text not null, user_id uuid not null references auth.users (id) on delete cascade,
  identity_data jsonb not null, provider text not null, created_at timestamptz default now(),
  email text generated always as (lower(identity_data ->> 'email')) stored, unique (provider_id, provider)
);
