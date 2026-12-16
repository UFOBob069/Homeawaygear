-- Additive release for the HomeAwayGear server. Stripe retains ownership of
-- hosts.published, hosts.status and hosts.plan. Access is computed at read time.
begin;
create table if not exists hag.members (
 id text primary key, email text not null, joined_at timestamptz default now() not null,
 agreed_at timestamptz, version text, source text, campaign text, medium text,
 verified text, challenge text, challenge_address text, challenge_until timestamptz,
 paused boolean default false not null, updates boolean default false not null,
 trial_end timestamptz, trial_plan text check(trial_plan in ('starter','plus','unlimited'))
);
create table if not exists hag.invites (
 code_hash text primary key, email text not null, plan text not null check(plan in ('starter','plus','unlimited')),
 created_at timestamptz default now() not null, expires timestamptz not null,
 redeemed text unique, used_at timestamptz, canceled boolean not null default false
);
create unique index if not exists one_founder_per_mailbox on hag.invites(lower(email)) where redeemed is not null;
create table if not exists hag.requests (
 id text primary key, kind text not null, email text not null, message text not null,
 website text, listing text, created_at timestamptz default now() not null, resolved boolean default false not null
);
create table if not exists hag.activity (
 day date default current_date not null, kind text not null, scope text not null,
 total bigint default 1 not null, primary key(day,kind,scope)
);
create table if not exists hag.mail (
 id text primary key, kind text not null, recipient_id text not null, state text not null default 'scheduled',
 attempts integer not null default 0, due timestamptz not null default now(), completed timestamptz
);
create index if not exists due_mail on hag.mail(due) where state in ('scheduled','sending');
create table if not exists hag.moderation (
 id text primary key, actor text not null, target text not null, action text not null,
 created_at timestamptz not null default now()
);
alter table hag.members enable row level security;
alter table hag.invites enable row level security;
alter table hag.requests enable row level security;
alter table hag.activity enable row level security;
alter table hag.mail enable row level security;
alter table hag.moderation enable row level security;
do $$
declare t text;
begin
  foreach t in array array['members','invites','requests','activity','mail','moderation'] loop
    execute format('revoke all on hag.%I from public',t);

    execute format('grant select,insert,update,delete on hag.%I to hag_runtime',t);
    if not exists (select 1 from pg_policies where schemaname='hag' and tablename=t and policyname='server_only') then
      execute format('create policy server_only on hag.%I to hag_runtime using(true) with check(true)',t);
    end if;
  end loop;
end $$;
create or replace view hag.directory with (security_invoker=true) as
select h.id,h.slug,h.profile,h.city,h.region,h.zips,h.customer,h.subscription,h.created_at,h.updated_at,
  case when x.founding then 'trialing' else h.status end as status,
  case when x.founding then m.trial_plan else h.plan end as plan,
  coalesce((h.published or x.founding) and not m.paused and m.agreed_at is not null and x.confirmed,false) as published,
  x.confirmed as verified, coalesce(m.paused,false) as paused, m.trial_end, m.updates, m.version,
  h.published as paid
from hag.hosts h left join hag.members m on m.id=h.id
cross join lateral (select coalesce(m.trial_end>now() and m.trial_plan is not null and h.subscription is null,false) as founding,
 coalesce(lower(h.profile->>'contactEmail')=m.verified,false) as confirmed) x;
grant select on hag.directory to hag_runtime;
commit;
