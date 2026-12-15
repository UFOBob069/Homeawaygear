-- Run in the HomeAwayGear project. Only the server role can access this schema.
begin;
create schema if not exists hag;
revoke all on schema hag from public;
create table if not exists hag.hosts (
 id text primary key, slug text unique not null, profile jsonb not null,
 city text not null, region text not null, zips text[] not null default '{}',
 customer text unique, subscription text, status text,
 plan text check (plan in ('starter','plus','unlimited')),
 published boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (not published or (plan is not null and status is not null and status in ('active','trialing')))
);
create index if not exists host_area on hag.hosts (lower(city) text_pattern_ops, lower(region)) where published;
create index if not exists host_zip on hag.hosts using gin(zips) where published;
create table if not exists hag.items (
 id text primary key, host_id text not null references hag.hosts(id) on delete cascade,
 item jsonb not null,created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists inventory on hag.items(host_id,created_at,id);
create index if not exists item_category on hag.items ((item->>'category'));
create index if not exists item_specs on hag.items using gin ((item->'specs') jsonb_path_ops);
create table if not exists hag.inquiries(
 id text primary key,host_id text not null references hag.hosts(id) on delete cascade,
 details jsonb not null,status text not null default 'new' check (status in ('new','contacted','closed')),
 created_at timestamptz not null default now()
);
create index if not exists host_inquiries on hag.inquiries(host_id,created_at desc);
create table if not exists hag.photos(
 id text primary key,owner_id text not null, content bytea not null check(octet_length(content) <= 850000),
 created_at timestamptz not null default now()
);
create index if not exists host_photos on hag.photos(owner_id,created_at);
create table if not exists hag.counters(
 id text primary key, bucket bigint not null, n int not null default 0
);
create table if not exists hag.checkout(
 host_id text primary key references hag.hosts(id) on delete cascade, attempt text not null, expires bigint not null, session_id text
);
create table if not exists hag.subscriptions(
 id text primary key, host_id text not null references hag.hosts(id) on delete cascade,
 customer text not null, status text not null, plan text, event_time bigint not null, created bigint not null, period_end bigint not null
);
create table if not exists hag.reviews(
 event_id text primary key,host_id text not null references hag.hosts(id) on delete cascade,
 subscription_id text not null,kind text not null,status text not null default 'open',created_at timestamptz not null default now()
);
revoke all on all tables in schema hag from public;
-- This schema is private, outside the Supabase Data API's exposed schemas.
-- A dedicated non-owner login is provisioned separately. No client API keys are used.
do $$
declare tbl record;
begin
 if exists (select 1 from pg_roles where rolname = 'hag_runtime') then
  grant usage on schema hag to hag_runtime;
  grant select, insert, update, delete on all tables in schema hag to hag_runtime;
  for tbl in select tablename from pg_tables where schemaname='hag' loop
   execute format('alter table hag.%I enable row level security',tbl.tablename);
   if not exists (select 1 from pg_policies where schemaname='hag' and tablename=tbl.tablename and policyname='server_only') then
    execute format('create policy server_only on hag.%I to hag_runtime using(true) with check(true)',tbl.tablename);
   end if;
  end loop;
 end if;
end $$;
commit;
