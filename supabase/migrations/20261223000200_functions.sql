-- RateMyFit: the entire data API.
--
-- These are SECURITY DEFINER because callers have no direct write access to any
-- table. Each one takes identity from auth.uid(), never from an argument, except
-- the service_ functions, which only the server's secret key may call.
-- Errors are short codes that the app turns into copy.

-- ---------------------------------------------------------------- helpers

create function private.fail(p_code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '%', p_code using errcode = 'P0001';
end $$;

create function private.current_profile() returns public.profiles
language plpgsql stable set search_path = '' as $$
declare me public.profiles;
begin
  select * into me from public.profiles where user_id = (select auth.uid());
  if me.user_id is null then perform private.fail('no_profile'); end if;
  if me.status = 'suspended' then perform private.fail('suspended'); end if;
  return me;
end $$;

create function private.require_moderator() returns uuid
language plpgsql stable set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if not exists (select 1 from private.accounts where user_id = uid and is_moderator) then
    perform private.fail('not_allowed');
  end if;
  return uid;
end $$;

-- Fixed-window counter. Returns false once the window is full.
create function private.hit(p_key text, p_max int, p_window interval) returns boolean
language plpgsql set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / extract(epoch from p_window)) * extract(epoch from p_window));
  n int;
begin
  insert into private.rate_limits as r (key, window_start) values (p_key, w)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into n;
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '2 days';
  end if;
  return n <= p_max;
end $$;

create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create function private.approved_photos(p_user uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', id, 'w', width, 'h', height, 'blur', blur)
    order by position, created_at), '[]'::jsonb)
  from public.photos where user_id = p_user and status = 'approved';
$$;

-- The public shape of a profile. Nothing outside this list leaves the server.
create function private.card(p public.profiles) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.public_id, 'username', p.username, 'name', p.display_name, 'bio', p.bio,
    'photos', private.approved_photos(p.user_id));
$$;

-- What a stranger may know about someone's score.
create function private.public_score(p_user uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'visibility', case when not p.show_score then 'private' when a.shown_total = 0 then 'collecting' else 'shown' end,
    'score', case when p.show_score and a.shown_total > 0 then round(a.shown_sum::numeric / a.shown_total, 1) end,
    'total', case when p.show_score then a.total end,
    'needed', (select min_ratings_to_reveal from private.settings))
  from public.profiles p join public.rating_aggregates a using (user_id)
  where p.user_id = p_user;
$$;

-- Samples the deck from a random starting point, then favours people who still
-- need ratings. p_viewer is null for signed-out visitors.
create function private.deck(p_viewer uuid, p_limit int, p_exclude uuid[]) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  r double precision := random();
  cooldown interval := (select skip_cooldown from private.settings);
  result jsonb;
begin
  with pool as (
    (select p.* from public.profiles p
     where p.discoverable and p.shuffle >= r and private.deck_ok(p, p_viewer, p_exclude, cooldown)
     order by p.shuffle limit 60)
    union all
    (select p.* from public.profiles p
     where p.discoverable and p.shuffle < r and private.deck_ok(p, p_viewer, p_exclude, cooldown)
     order by p.shuffle limit 60)
  ), picked as (
    select p.user_id,
           -ln(1 - random()) / (case when a.total < 5 then 3 when a.total < 25 then 1.5 else 1 end) as rank
    from pool p join public.rating_aggregates a using (user_id)
    order by rank limit p_limit
  )
  select coalesce(jsonb_agg(private.card(p) order by k.rank), '[]'::jsonb) into result
  from picked k join public.profiles p using (user_id);
  return result;
end $$;

create function private.deck_ok(p public.profiles, p_viewer uuid, p_exclude uuid[], p_cooldown interval) returns boolean
language sql stable set search_path = '' as $$
  select p.public_id <> all (p_exclude) and (p_viewer is null or (
    p.user_id <> p_viewer
    and not exists (select 1 from public.ratings r where r.rater_id = p_viewer and r.target_id = p.user_id)
    and not exists (select 1 from public.impressions i where i.viewer_id = p_viewer and i.target_id = p.user_id and i.seen_at > now() - p_cooldown)
    and not exists (select 1 from public.reports x where x.reporter_id = p_viewer and x.target_id = p.user_id)
    and not private.is_blocked(p_viewer, p.user_id)));
$$;

-- Someone else's profile that the caller may act on, or an error.
create function private.target(p_public_id uuid, p_me uuid) returns public.profiles
language plpgsql stable set search_path = '' as $$
declare t public.profiles;
begin
  select * into t from public.profiles where public_id = p_public_id;
  if t.user_id is null or t.status <> 'active' or t.visibility = 'hidden' or private.is_blocked(p_me, t.user_id) then
    perform private.fail('not_found');
  end if;
  return t;
end $$;

-- Not exposed. The leaderboards are out of scope for the first release; this is
-- the query they need. Only people who chose a public score are eligible.
create function private.leaderboard(p_kind text, p_since timestamptz default null, p_limit int default 50)
returns table (public_id uuid, username text, score numeric, total bigint)
language sql stable set search_path = '' as $$
  select p.public_id, p.username, round(avg(r.score), 1), count(*)
  from public.ratings r join public.profiles p on p.user_id = r.target_id
  where r.counted and p.discoverable and p.show_score and (p_since is null or r.created_at >= p_since)
  group by p.user_id
  having count(*) >= (select min_ratings_to_reveal from private.settings)
  order by case when p_kind = 'top' then avg(r.score) else count(*) end desc
  limit least(p_limit, 100);
$$;

-- ---------------------------------------------------------------- your account

create function public.create_profile(p_username text, p_birthdate date, p_accept_terms boolean, p_invite_code text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  uname text := lower(trim(p_username));
  referrer uuid;
begin
  if uid is null then perform private.fail('signed_out'); end if;
  if p_accept_terms is not true then perform private.fail('terms_required'); end if;
  if p_birthdate is null or p_birthdate < date '1900-01-01' then perform private.fail('bad_birthdate'); end if;
  if p_birthdate > (current_date - interval '18 years') then perform private.fail('underage'); end if;
  if uname !~ '^[a-z0-9_]{3,20}$' then perform private.fail('bad_username'); end if;
  if uname in ('admin', 'administrator', 'moderator', 'support', 'ratemyfit', 'official', 'help', 'root', 'system') then
    perform private.fail('username_taken');
  end if;
  begin
    insert into public.profiles (user_id, username) values (uid, uname);
  exception when unique_violation then
    if exists (select 1 from public.profiles where user_id = uid) then perform private.fail('profile_exists'); end if;
    perform private.fail('username_taken');
  end;
  insert into private.accounts (user_id, birthdate) values (uid, p_birthdate);
  if p_invite_code is not null then
    select user_id into referrer from public.profiles where invite_code = p_invite_code and user_id <> uid;
    if referrer is not null then
      insert into public.referrals (referred_id, referrer_id) values (uid, referrer);
    end if;
  end if;
end $$;

create function public.update_profile(p_username text, p_display_name text, p_bio text, p_visibility text, p_show_score boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.current_profile();
  uname text := lower(trim(p_username));
begin
  if uname !~ '^[a-z0-9_]{3,20}$' then perform private.fail('bad_username'); end if;
  if uname <> me.username and uname in ('admin', 'administrator', 'moderator', 'support', 'ratemyfit', 'official', 'help', 'root', 'system') then
    perform private.fail('username_taken');
  end if;
  update public.profiles
  set username = uname, display_name = trim(p_display_name), bio = trim(p_bio),
      visibility = p_visibility, show_score = p_show_score
  where user_id = me.user_id;
exception when unique_violation then
  perform private.fail('username_taken');
end $$;

-- Everything the signed-in pages need about you, in one round trip.
create function public.get_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles;
  a public.rating_aggregates;
  acc private.accounts;
  cfg private.settings;
begin
  select * into me from public.profiles where user_id = (select auth.uid());
  if me.user_id is null then return null; end if;
  select * into a from public.rating_aggregates where user_id = me.user_id;
  select * into acc from private.accounts where user_id = me.user_id;
  select * into cfg from private.settings;
  return jsonb_build_object(
    'id', me.public_id, 'username', me.username, 'name', me.display_name, 'bio', me.bio,
    'visibility', me.visibility, 'show_score', me.show_score, 'status', me.status,
    'invite_code', me.invite_code, 'is_moderator', acc.is_moderator,
    'photos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'w', width, 'h', height, 'blur', blur, 'status', status, 'reason', rejection_reason)
        order by position, created_at), '[]'::jsonb) from public.photos where user_id = me.user_id),
    'max_photos', cfg.max_photos,
    'total', a.total,
    'needed', cfg.min_ratings_to_reveal,
    'batch', cfg.reveal_batch,
    'score', case when a.shown_total > 0 then round(a.shown_sum::numeric / a.shown_total, 1) end,
    'dist', case when a.shown_total > 0 then to_jsonb(a.shown_dist) end,
    'shown_total', a.shown_total,
    'new', greatest(a.total - acc.ratings_seen, 0),
    'seen_by', (select count(*) from public.impressions where target_id = me.user_id),
    'link_visits', (select visits from private.link_visits where user_id = me.user_id),
    'joined', (select count(*) from public.referrals where referrer_id = me.user_id));
end $$;

-- Ratings per day for the last two weeks. Days, not times, and never scores.
create function public.get_my_activity() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.current_profile(); result jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('day', d, 'count', n) order by d desc), '[]'::jsonb) into result
  from (select created_at::date d, count(*) n from public.ratings
        where target_id = me.user_id and counted and created_at > now() - interval '14 days' group by 1) t;
  update private.accounts set ratings_seen = (select total from public.rating_aggregates where user_id = me.user_id)
  where user_id = me.user_id;
  return result;
end $$;

create function public.make_cover_photo(p_photo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.current_profile();
begin
  if not exists (select 1 from public.photos where id = p_photo and user_id = me.user_id) then
    perform private.fail('not_found');
  end if;
  update public.photos ph set position = o.n
  from (select id, row_number() over (order by (id <> p_photo), position, created_at) - 1 as n
        from public.photos where user_id = me.user_id) o
  where ph.id = o.id;
end $$;

-- ---------------------------------------------------------------- the loop

create function public.get_deck(p_limit int default 8, p_exclude uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.current_profile();
begin
  if not private.hit('deck:' || me.user_id, (select decks_per_10_minutes from private.settings), '10 minutes') then
    perform private.fail('slow_down');
  end if;
  return private.deck(me.user_id, least(greatest(p_limit, 1), 12), coalesce(p_exclude[1:50], '{}'));
end $$;

create function public.rate_profile(p_target uuid, p_score int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.current_profile();
  t public.profiles;
  cfg private.settings;
begin
  if p_score is null or p_score not between 1 and 10 then perform private.fail('bad_score'); end if;
  if me.public_id = p_target then perform private.fail('own_profile'); end if;
  select * into cfg from private.settings;
  if not private.hit('rate-m:' || me.user_id, cfg.ratings_per_minute, '1 minute')
     or not private.hit('rate-d:' || me.user_id, cfg.ratings_per_day, '1 day') then
    perform private.fail('slow_down');
  end if;
  t := private.target(p_target, me.user_id);
  if not exists (select 1 from public.photos where user_id = t.user_id and status = 'approved') then
    perform private.fail('not_found');
  end if;
  begin
    insert into public.ratings (rater_id, target_id, score) values (me.user_id, t.user_id, p_score);
  exception when unique_violation then
    perform private.fail('already_rated');
  end;
  insert into public.impressions (viewer_id, target_id) values (me.user_id, t.user_id)
  on conflict do nothing;
  return private.public_score(t.user_id);
end $$;

create function public.skip_profile(p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.current_profile(); t public.profiles;
begin
  if not private.hit('skip:' || me.user_id, 120, '1 minute') then perform private.fail('slow_down'); end if;
  if me.public_id = p_target then return; end if;
  t := private.target(p_target, me.user_id);
  insert into public.impressions (viewer_id, target_id) values (me.user_id, t.user_id)
  on conflict (viewer_id, target_id) do update set seen_at = now();
end $$;

-- ---------------------------------------------------------------- safety

create function public.report_profile(p_target uuid, p_reason text, p_details text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.current_profile();
  t public.profiles;
  cfg private.settings;
begin
  select * into cfg from private.settings;
  if not private.hit('report:' || me.user_id, cfg.reports_per_day, '1 day') then perform private.fail('slow_down'); end if;
  if me.public_id = p_target then perform private.fail('own_profile'); end if;
  t := private.target(p_target, me.user_id);
  insert into public.reports (reporter_id, target_id, reason, details)
  values (me.user_id, t.user_id, p_reason, left(trim(coalesce(p_details, '')), 300))
  on conflict (reporter_id, target_id) do nothing;
  -- Enough separate people, or any report of a minor, takes the profile down
  -- until a moderator has looked at it.
  if p_reason = 'underage'
     or (select count(*) from public.reports where target_id = t.user_id and status = 'open') >= cfg.reports_before_review then
    update public.profiles set status = 'review' where user_id = t.user_id and status = 'active';
  end if;
end $$;

create function public.block_profile(p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.current_profile(); t uuid;
begin
  if me.public_id = p_target then perform private.fail('own_profile'); end if;
  select user_id into t from public.profiles where public_id = p_target;
  if t is null then perform private.fail('not_found'); end if;
  insert into public.blocks (blocker_id, blocked_id) values (me.user_id, t) on conflict do nothing;
end $$;

create function public.unblock_profile(p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.current_profile();
begin
  delete from public.blocks b using public.profiles p
  where b.blocker_id = me.user_id and b.blocked_id = p.user_id and p.public_id = p_target;
end $$;

create function public.get_my_blocks() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := private.current_profile();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.public_id, 'username', p.username) order by b.created_at desc), '[]'::jsonb)
          from public.blocks b join public.profiles p on p.user_id = b.blocked_id where b.blocker_id = me.user_id);
end $$;

-- ---------------------------------------------------------------- moderators

create function public.mod_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_moderator();
  return jsonb_build_object(
    'photos', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select ph.id, ph.width w, ph.height h, ph.blur, p.username, ph.created_at
      from public.photos ph join public.profiles p using (user_id)
      where ph.status = 'pending' order by ph.created_at limit 30) x),
    'pending', (select count(*) from public.photos where status = 'pending'),
    'reports', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select p.public_id id, p.username, p.status, private.approved_photos(p.user_id) photos,
             count(*) as count, jsonb_agg(jsonb_build_object('reason', r.reason, 'details', r.details)) items
      from public.reports r join public.profiles p on p.user_id = r.target_id
      where r.status = 'open' group by p.user_id order by count(*) desc, min(r.created_at) limit 30) x));
end $$;

create function public.mod_review_photo(p_photo uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_moderator();
begin
  update public.photos
  set status = case when p_approve then 'approved' else 'rejected' end,
      rejection_reason = case when p_approve then null else left(p_reason, 200) end,
      reviewed_at = now(), reviewed_by = uid
  where id = p_photo;
  if not found then perform private.fail('not_found'); end if;
end $$;

-- dismiss: the profile is fine. suspend: it comes down and its votes stop counting.
create function public.mod_resolve_reports(p_target uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_moderator(); t uuid;
begin
  if p_action not in ('dismiss', 'suspend') then perform private.fail('bad_action'); end if;
  select user_id into t from public.profiles where public_id = p_target;
  if t is null or t = uid then perform private.fail('not_found'); end if;
  update public.reports set status = case when p_action = 'suspend' then 'actioned' else 'dismissed' end
  where target_id = t and status = 'open';
  update public.profiles set status = case when p_action = 'suspend' then 'suspended' else 'active' end where user_id = t;
  if p_action = 'suspend' then
    update public.ratings set counted = false where rater_id = t and counted;
  end if;
end $$;

-- ---------------------------------------------------------------- server only

create function public.service_hit_limit(p_key text, p_max int, p_seconds int) returns boolean
language sql security definer set search_path = '' as $$
  select private.hit(p_key, p_max, make_interval(secs => p_seconds));
$$;

create function public.service_guest_deck(p_limit int default 6) returns jsonb
language sql security definer set search_path = '' as $$
  select private.deck(null, least(p_limit, 8), '{}');
$$;

-- p_viewer is the verified session's user id, or null.
create function public.service_get_profile(p_username text, p_viewer uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.profiles; mine smallint;
begin
  select * into t from public.profiles where username = lower(p_username);
  if t.user_id is null or t.status <> 'active' then return null; end if;
  if t.user_id is distinct from p_viewer and (t.visibility = 'hidden'
     or (p_viewer is not null and private.is_blocked(p_viewer, t.user_id))) then
    return null;
  end if;
  select score into mine from public.ratings where rater_id = p_viewer and target_id = t.user_id;
  return private.card(t) || jsonb_build_object(
    'mine', t.user_id is not distinct from p_viewer, 'your_score', mine, 'rating', private.public_score(t.user_id));
end $$;

create function public.service_record_visit(p_username text) returns void
language sql security definer set search_path = '' as $$
  update private.link_visits v set visits = visits + 1
  from public.profiles p where p.user_id = v.user_id and p.username = lower(p_username);
$$;

create function public.service_photo(p_photo uuid, p_viewer uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('path', ph.path, 'public', x.pub)
  from public.photos ph join public.profiles p using (user_id),
  lateral (select ph.status = 'approved' and p.status = 'active' and p.visibility <> 'hidden' as pub) x
  where ph.id = p_photo and (x.pub or ph.user_id = p_viewer
    or exists (select 1 from private.accounts a where a.user_id = p_viewer and a.is_moderator));
$$;

-- Called before the server spends time decoding an upload.
create function public.service_begin_upload(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cfg private.settings; me public.profiles;
begin
  select * into cfg from private.settings;
  select * into me from public.profiles where user_id = p_user;
  if me.user_id is null then perform private.fail('no_profile'); end if;
  if me.status = 'suspended' then perform private.fail('suspended'); end if;
  if (select count(*) from public.photos where user_id = p_user) >= cfg.max_photos then perform private.fail('too_many_photos'); end if;
  if not private.hit('upload:' || p_user, cfg.uploads_per_day, '1 day') then perform private.fail('slow_down'); end if;
end $$;

create function public.service_add_photo(p_user uuid, p_id uuid, p_path text, p_width int, p_height int, p_blur text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where user_id = p_user for update; -- serialises the count below
  if (select count(*) from public.photos where user_id = p_user) >= (select max_photos from private.settings) then
    perform private.fail('too_many_photos');
  end if;
  insert into public.photos (id, user_id, path, width, height, blur, consent_at, position)
  values (p_id, p_user, p_path, p_width, p_height, p_blur, now(),
          (select coalesce(max(position) + 1, 0) from public.photos where user_id = p_user));
end $$;

create function public.service_delete_photo(p_user uuid, p_photo uuid) returns text
language sql security definer set search_path = '' as $$
  delete from public.photos where id = p_photo and user_id = p_user returning path;
$$;

-- ---------------------------------------------------------------- grants

revoke execute on all functions in schema private from public;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_profile(text, date, boolean, text),
  public.update_profile(text, text, text, text, boolean),
  public.get_me(), public.get_my_activity(), public.make_cover_photo(uuid),
  public.get_deck(int, uuid[]), public.rate_profile(uuid, int), public.skip_profile(uuid),
  public.report_profile(uuid, text, text), public.block_profile(uuid), public.unblock_profile(uuid), public.get_my_blocks(),
  public.mod_queue(), public.mod_review_photo(uuid, boolean, text), public.mod_resolve_reports(uuid, text)
to authenticated;
grant execute on function
  public.service_hit_limit(text, int, int), public.service_guest_deck(int), public.service_get_profile(text, uuid),
  public.service_record_visit(text), public.service_photo(uuid, uuid), public.service_begin_upload(uuid),
  public.service_add_photo(uuid, uuid, text, int, int, text), public.service_delete_photo(uuid, uuid)
to service_role;
