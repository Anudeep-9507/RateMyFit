-- RateMyFit: tables, constraints, indexes, triggers and row level security.
--
-- Access model
--   * anon has no database access at all. Signed-out pages are rendered by the
--     Next.js server, which rate limits by IP before it reads anything.
--   * authenticated can read a few of its own rows, and does everything else
--     through the functions in the next migration.
--   * ratings are never readable by the person who was rated.

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- settings

create table private.settings (
  id boolean primary key default true check (id),
  min_ratings_to_reveal int not null default 5 check (min_ratings_to_reveal >= 3),
  -- A visible score only moves after this many new ratings, so nobody can work
  -- out a single vote by comparing the score before and after it.
  reveal_batch int not null default 3 check (reveal_batch >= 1),
  reports_before_review int not null default 3 check (reports_before_review >= 1),
  max_photos int not null default 4,
  skip_cooldown interval not null default '7 days',
  ratings_per_minute int not null default 40,
  ratings_per_day int not null default 800,
  decks_per_10_minutes int not null default 60,
  uploads_per_day int not null default 20,
  reports_per_day int not null default 20
);
insert into private.settings default values;

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- The only identifier that leaves the server. The auth id stays private.
  public_id uuid not null unique default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null default '' check (char_length(display_name) <= 30),
  bio text not null default '' check (char_length(bio) <= 80),
  visibility text not null default 'public' check (visibility in ('public', 'link', 'hidden')),
  show_score boolean not null default true,
  status text not null default 'active' check (status in ('active', 'review', 'suspended')),
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  -- Maintained by trigger: public, active, and has an approved photo.
  discoverable boolean not null default false,
  -- Random position used to sample the discovery deck without scanning the table.
  shuffle double precision not null default random(),
  created_at timestamptz not null default now()
);
create index profiles_deck_idx on public.profiles (shuffle) where discoverable;

-- Personal data lives apart from anything a public query touches.
create table private.accounts (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  birthdate date not null,
  terms_accepted_at timestamptz not null default now(),
  ratings_seen int not null default 0,
  is_moderator boolean not null default false
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  path text not null unique,
  width int not null check (width > 0),
  height int not null check (height > 0),
  blur text not null check (char_length(blur) < 2000),
  position int not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text check (char_length(rejection_reason) <= 200),
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null
);
create index photos_user_idx on public.photos (user_id, position, created_at);
create index photos_queue_idx on public.photos (created_at) where status = 'pending';
create index photos_reviewer_idx on public.photos (reviewed_by) where reviewed_by is not null;

-- ---------------------------------------------------------------- ratings

create table public.ratings (
  rater_id uuid not null references public.profiles (user_id) on delete cascade,
  target_id uuid not null references public.profiles (user_id) on delete cascade,
  score smallint not null check (score between 1 and 10),
  -- Ratings from suspended accounts are kept but stop counting.
  counted boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (rater_id, target_id),
  constraint no_self_rating check (rater_id <> target_id)
);
create index ratings_target_idx on public.ratings (target_id, created_at desc) where counted;

create table public.rating_aggregates (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  total int not null default 0 check (total >= 0),
  sum int not null default 0 check (sum >= 0),
  dist int[] not null default array_fill(0, array[10]) check (array_length(dist, 1) = 10),
  -- The snapshot people actually see. See settings.reveal_batch.
  shown_total int not null default 0,
  shown_sum int not null default 0,
  shown_dist int[] not null default array_fill(0, array[10])
);
create index rating_aggregates_total_idx on public.rating_aggregates (total desc);

-- Who has already seen whom. Powers "seen by" and keeps the deck fresh.
create table public.impressions (
  viewer_id uuid not null references public.profiles (user_id) on delete cascade,
  target_id uuid not null references public.profiles (user_id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (viewer_id, target_id)
);
create index impressions_target_idx on public.impressions (target_id);

-- ---------------------------------------------------------------- safety

create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles (user_id) on delete cascade,
  target_id uuid not null references public.profiles (user_id) on delete cascade,
  reason text not null check (reason in ('not_them', 'underage', 'sexual', 'harassment', 'spam', 'other')),
  details text not null default '' check (char_length(details) <= 300),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  constraint no_self_report check (reporter_id <> target_id),
  unique (reporter_id, target_id)
);
create index reports_open_idx on public.reports (target_id, created_at) where status = 'open';

create table public.blocks (
  blocker_id uuid not null references public.profiles (user_id) on delete cascade,
  blocked_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint no_self_block check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- ---------------------------------------------------------------- growth

create table public.referrals (
  referred_id uuid primary key references public.profiles (user_id) on delete cascade,
  referrer_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint no_self_referral check (referred_id <> referrer_id)
);
create index referrals_referrer_idx on public.referrals (referrer_id);

create table private.link_visits (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  visits int not null default 0
);

create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
create index rate_limits_cleanup_idx on private.rate_limits (window_start);

-- ---------------------------------------------------------------- triggers

create function private.refresh_discoverable(p_user uuid) returns void
language sql set search_path = '' as $$
  update public.profiles p
  set discoverable = d.ok
  from (
    select pr.visibility = 'public' and pr.status = 'active' and exists (
      select 1 from public.photos ph where ph.user_id = pr.user_id and ph.status = 'approved'
    ) as ok
    from public.profiles pr where pr.user_id = p_user
  ) d
  where p.user_id = p_user and p.discoverable is distinct from d.ok;
$$;

create function private.on_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_discoverable(new.user_id);
  return null;
end $$;
create trigger profiles_discoverable
  after insert or update of visibility, status on public.profiles
  for each row execute function private.on_profile_change();

create function private.on_photo_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_discoverable(coalesce(new.user_id, old.user_id));
  return null;
end $$;
create trigger photos_discoverable
  after insert or delete or update of status on public.photos
  for each row execute function private.on_photo_change();

create function private.on_profile_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.rating_aggregates (user_id) values (new.user_id);
  insert into private.link_visits (user_id) values (new.user_id);
  return null;
end $$;
create trigger profiles_created
  after insert on public.profiles
  for each row execute function private.on_profile_created();

-- Applies one rating to the running totals, then decides whether the visible
-- snapshot may move. The row lock taken by the first update serialises votes
-- for the same person.
create function private.apply_rating(p_target uuid, p_score int, p_delta int) returns void
language plpgsql set search_path = '' as $$
declare
  cfg private.settings;
  agg public.rating_aggregates;
begin
  update public.rating_aggregates
  set total = total + p_delta,
      sum = sum + p_score * p_delta,
      dist[p_score] = dist[p_score] + p_delta
  where user_id = p_target
  returning * into agg;
  if not found then return; end if; -- the rated profile is being deleted

  select * into cfg from private.settings;
  if agg.total < cfg.min_ratings_to_reveal then
    update public.rating_aggregates
    set shown_total = 0, shown_sum = 0, shown_dist = array_fill(0, array[10])
    where user_id = p_target and shown_total <> 0;
  elsif agg.shown_total = 0 or abs(agg.total - agg.shown_total) >= cfg.reveal_batch then
    update public.rating_aggregates
    set shown_total = total, shown_sum = sum, shown_dist = dist
    where user_id = p_target;
  end if;
end $$;

create function private.on_rating_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.counted then
    perform private.apply_rating(old.target_id, old.score, -1);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.counted then
    perform private.apply_rating(new.target_id, new.score, 1);
  end if;
  return null;
end $$;
create trigger ratings_aggregate
  after insert or update or delete on public.ratings
  for each row execute function private.on_rating_change();

-- ---------------------------------------------------------------- row level security

alter table private.settings enable row level security;
alter table private.accounts enable row level security;
alter table private.link_visits enable row level security;
alter table private.rate_limits enable row level security;
alter table public.profiles enable row level security;
alter table public.photos enable row level security;
alter table public.ratings enable row level security;
alter table public.rating_aggregates enable row level security;
alter table public.impressions enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.referrals enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.photos, public.ratings, public.blocks to authenticated;

create policy "Read your own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own photos" on public.photos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read ratings you gave" on public.ratings
  for select to authenticated using ((select auth.uid()) = rater_id);
create policy "Read your own blocks" on public.blocks
  for select to authenticated using ((select auth.uid()) = blocker_id);
-- No insert, update or delete policies exist on purpose. rating_aggregates,
-- impressions, reports and referrals have no policies: only functions use them.

-- ---------------------------------------------------------------- storage

-- Private bucket with no storage policies: only the server can write to it,
-- after it has decoded, re-encoded and stripped the image.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/webp'])
on conflict (id) do nothing;
