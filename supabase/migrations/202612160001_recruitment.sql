begin;
create table if not exists hag.prospects (
  id text primary key,
  email text not null unique check (email=lower(email)),
  business text not null,
  contact text not null default '',
  city text not null default '',
  notes text not null default '',
  follow_up date,
  permission text,
  consent_at timestamptz,
  unsubscribed_at timestamptz,
  optout uuid not null unique default gen_random_uuid(),
  actor text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists hag.outreach (
  id text primary key,
  prospect text not null references hag.prospects(id),
  code_hash text not null unique references hag.invites(code_hash),
  intro text not null,
  subject text not null,
  state text not null default 'draft' check(state in ('draft','sending','sent','failed','uncertain')),
  first_attempt timestamptz,
  sent_at timestamptz,
  provider_id text,
  signup_uid text unique,
  signup_at timestamptz,
  actor text not null,
  created_at timestamptz not null default now()
);
create index if not exists outreach_prospect_time on hag.outreach(prospect,created_at desc);
alter table hag.prospects enable row level security;
alter table hag.outreach enable row level security;
revoke all on hag.prospects,hag.outreach from public, anon, authenticated;
grant select,insert,update on hag.prospects,hag.outreach to hag_runtime;
create policy recruitment_server on hag.prospects for all to hag_runtime using(true) with check(true);
create policy invitations_server on hag.outreach for all to hag_runtime using(true) with check(true);
commit;
select to_regclass('hag.prospects')::text as contacts,to_regclass('hag.outreach')::text as invitations;
