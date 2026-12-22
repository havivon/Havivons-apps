-- Visit statistics for all of Havivon's sites (visits.html shows them, assets/stats.js records them).
-- Everything lives in its own schema, "stats", next to the other things in the same Supabase project.
-- Kept per hit: a random browser id, the app, the page path and coarse facts. No IP, no name, no full address.
-- The tables are closed to the public API; only the public.stats_* functions below reach them.

create schema if not exists stats;
revoke all on schema stats from public, anon, authenticated;

create table if not exists stats.hits (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor uuid not null,
  app text not null,
  -- visit: a page of the app's own site was loaded; page: its page on the apps site;
  -- download / open: a click on that button on the apps site
  kind text not null check (kind in ('visit', 'page', 'download', 'open')),
  path text,
  device text,
  browser text,
  os text,
  country text,
  ref text
);
create index if not exists hits_at on stats.hits (at);
create index if not exists hits_app_at on stats.hits (app, at);
create index if not exists hits_visitor_at on stats.hits (visitor, at);

-- one row: the owner's password (bcrypt) and until when it may be chosen on visits.html
create table if not exists stats.owner (
  one boolean primary key default true check (one),
  pass_hash text,
  setup_until timestamptz
);
create table if not exists stats.sessions (
  token_hash bytea primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists stats.login_fails (at timestamptz not null default now());

alter table stats.hits enable row level security;
alter table stats.owner enable row level security;
alter table stats.sessions enable row level security;
alter table stats.login_fails enable row level security;

-- ---------- recording (anyone) ----------
create or replace function public.stats_hit(
  p_visitor uuid, p_app text, p_kind text,
  p_path text default null, p_device text default null, p_browser text default null,
  p_os text default null, p_ref text default null
) returns void
language plpgsql security definer set search_path to ''
as $$
declare
  h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_country text := upper(h ->> 'cf-ipcountry');
begin
  if p_visitor is null or p_app is null or p_app !~ '^[a-z0-9-]{1,40}$'
     or p_kind is null or p_kind not in ('visit', 'page', 'download', 'open')
     or coalesce(h ->> 'user-agent', '') ~* 'bot|crawl|spider|slurp|headless|lighthouse|preview' then
    return;
  end if;
  -- the same thing again within 10 seconds (double click, instant reload) is one hit
  if exists (select 1 from stats.hits x
             where x.visitor = p_visitor and x.at > now() - interval '10 seconds'
               and x.app = p_app and x.kind = p_kind and x.path is not distinct from p_path) then
    return;
  end if;
  if (select count(*) from stats.hits x where x.visitor = p_visitor and x.at > now() - interval '1 hour') >= 200
  or (select count(*) from stats.hits x where x.at > now() - interval '1 minute') >= 300
  or (select count(*) from stats.hits x where x.at > now() - interval '24 hours') >= 20000 then
    return;
  end if;
  insert into stats.hits (visitor, app, kind, path, device, browser, os, country, ref)
  values (p_visitor, p_app, p_kind,
          case when p_path ~ '^/[A-Za-z0-9._~/-]{0,63}$' then p_path end,
          case when p_device in ('mobile', 'tablet', 'desktop') then p_device end,
          case when p_browser in ('chrome', 'safari', 'firefox', 'edge', 'samsung', 'opera') then p_browser else 'other' end,
          case when p_os in ('ios', 'android', 'windows', 'macos', 'linux') then p_os else 'other' end,
          case when v_country ~ '^[A-Z]{2}$' and v_country <> 'XX' then v_country end,
          case when p_ref ~ '^[a-z0-9.-]{1,100}$' then p_ref end);
end
$$;

-- ---------- the owner's password ----------
create or replace function stats.new_session() returns text
language plpgsql security definer set search_path to ''
as $$
declare v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into stats.sessions (token_hash, expires_at)
  values (extensions.digest(v_token, 'sha256'), now() + interval '180 days');
  return v_token;
end
$$;

create or replace function stats.session_ok(p_token text) returns boolean
language sql stable security definer set search_path to ''
as $$
  select p_token is not null and length(p_token) = 64 and exists (
    select 1 from stats.sessions s
    where s.token_hash = extensions.digest(p_token, 'sha256') and s.expires_at > now());
$$;

-- 'setup': no password yet and it may be chosen now; 'closed': none and the time passed; 'login': there is one
create or replace function public.stats_state() returns text
language sql stable security definer set search_path to ''
as $$
  select coalesce((select case when o.pass_hash is not null then 'login'
                               when o.setup_until > now() then 'setup' else 'closed' end
                   from stats.owner o), 'closed');
$$;

create or replace function public.stats_setup(p_pass text) returns jsonb
language plpgsql security definer set search_path to ''
as $$
begin
  if p_pass is null or length(p_pass) < 8 or octet_length(p_pass) > 72 then
    return jsonb_build_object('ok', false, 'reason', 'length');
  end if;
  update stats.owner o set pass_hash = extensions.crypt(p_pass, extensions.gen_salt('bf', 10)), setup_until = null
  where o.one and o.pass_hash is null and o.setup_until > now();
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  return jsonb_build_object('ok', true, 'token', stats.new_session());
end
$$;

create or replace function public.stats_login(p_pass text) returns jsonb
language plpgsql security definer set search_path to ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stats:login', 0));
  delete from stats.login_fails f where f.at < now() - interval '15 minutes';
  if (select count(*) from stats.login_fails) >= 15 then
    return jsonb_build_object('ok', false, 'reason', 'wait');
  end if;
  if p_pass is null or octet_length(p_pass) > 72 or not exists (
    select 1 from stats.owner o where o.pass_hash is not null and o.pass_hash = extensions.crypt(p_pass, o.pass_hash)) then
    insert into stats.login_fails default values;
    return jsonb_build_object('ok', false, 'reason', 'wrong');
  end if;
  delete from stats.sessions s where s.expires_at < now();
  return jsonb_build_object('ok', true, 'token', stats.new_session());
end
$$;

create or replace function public.stats_logout(p_token text) returns void
language sql security definer set search_path to ''
as $$
  delete from stats.sessions s where s.token_hash = extensions.digest(p_token, 'sha256');
$$;

-- ---------- the report (owner only) ----------
-- p_app null = all sites together. A visit is a run of page loads by one browser with no break over 30 minutes.
-- CHKOBBA keeps its own counter (private.site_visits); its rows are read from there.
create or replace function public.stats_report(p_token text, p_app text default null, p_days integer default 30)
returns jsonb
language plpgsql security definer set search_path to ''
as $$
declare
  tz constant text := 'Asia/Jerusalem';
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today date := (now() at time zone tz)::date;
  v_from date := v_today - (v_days - 1);
  v_since timestamptz := v_from::timestamp at time zone tz;
  v_prev timestamptz := (v_from - v_days)::timestamp at time zone tz;
  v_unit text := case when v_days = 1 then 'hour' when v_days <= 31 then 'day' when v_days <= 100 then 'week' else 'month' end;
  v_out jsonb;
begin
  if not stats.session_ok(p_token) then
    return jsonb_build_object('ok', false, 'reason', 'login');
  end if;
  delete from stats.hits h where h.at < now() - interval '800 days';

  with raw as (
    select h.at, h.visitor, h.app, h.kind, h.path, h.device, h.browser, h.os, h.country, h.ref
    from stats.hits h where h.at >= v_prev - interval '30 minutes'
    union all  -- an app's page on the apps site is also a visit to the apps site
    select h.at, h.visitor, 'home', 'visit', '/app', h.device, h.browser, h.os, h.country, h.ref
    from stats.hits h where h.kind = 'page' and h.at >= v_prev - interval '30 minutes'
    union all
    select c.created_at, c.visitor_id, 'chkobba', 'visit', c.page, c.device, c.browser, c.os, c.country, c.referrer_host
    from private.site_visits c where c.created_at >= v_prev - interval '30 minutes'
  ),
  marked as (
    select r.*, r.kind = 'visit' and coalesce(r.at - lag(r.at) over (partition by r.app, r.visitor, r.kind order by r.at) > interval '30 minutes', true) as starts
    from raw r
  ),
  every as (select * from marked m where m.at >= v_since),
  cur as (select * from every e where p_app is null or e.app = p_app),
  prev as (select * from marked m where m.at >= v_prev and m.at < v_since and (p_app is null or m.app = p_app)),
  buckets as (
    select g as b from generate_series(
      case v_unit when 'week' then date_trunc('week', v_from::timestamp + interval '1 day') - interval '1 day'
                  when 'month' then date_trunc('month', v_from::timestamp)
                  else v_from::timestamp end,
      case v_unit when 'hour' then v_today::timestamp + interval '23 hours' else v_today::timestamp end,
      ('1 ' || v_unit)::interval) g
  ),
  binned as (
    select case v_unit when 'week' then date_trunc('week', (c.at at time zone tz) + interval '1 day') - interval '1 day'
                       else date_trunc(v_unit, c.at at time zone tz) end as b,
           count(*) filter (where c.starts) visits, count(distinct c.visitor) visitors,
           count(*) filter (where c.kind = 'page') pages,
           count(*) filter (where c.kind = 'download') downloads, count(*) filter (where c.kind = 'open') opens
    from cur c group by 1
  )
  select jsonb_build_object(
    'ok', true, 'days', v_days, 'unit', v_unit,
    'since', v_since, 'prev_since', v_prev,
    'first_at', case when p_app = 'chkobba' then (select min(c.created_at) from private.site_visits c)
                     else (select min(h.at) from stats.hits h) end,
    'total', (select jsonb_build_object('visits', count(*) filter (where c.starts), 'visitors', count(distinct c.visitor),
                'pages', count(*) filter (where c.kind = 'page'), 'downloads', count(*) filter (where c.kind = 'download'),
                'opens', count(*) filter (where c.kind = 'open')) from cur c),
    'prev', (select jsonb_build_object('visits', count(*) filter (where c.starts), 'visitors', count(distinct c.visitor),
                'pages', count(*) filter (where c.kind = 'page'), 'downloads', count(*) filter (where c.kind = 'download'),
                'opens', count(*) filter (where c.kind = 'open')) from prev c),
    'series', (select jsonb_agg(jsonb_build_object('at', to_char(k.b, 'YYYY-MM-DD"T"HH24:MI'),
                'visits', coalesce(n.visits, 0), 'visitors', coalesce(n.visitors, 0), 'pages', coalesce(n.pages, 0),
                'downloads', coalesce(n.downloads, 0), 'opens', coalesce(n.opens, 0)) order by k.b)
               from buckets k left join binned n on n.b = k.b),
    'apps', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from (
                select e.app, count(*) filter (where e.starts) visits, count(distinct e.visitor) visitors,
                       count(*) filter (where e.kind = 'page') pages, count(*) filter (where e.kind = 'download') downloads,
                       count(*) filter (where e.kind = 'open') opens, max(e.at) last_at
                from every e group by e.app) q),
    -- the breakdowns count visitors, not clicks; pages count loads
    'by', jsonb_build_object(
      'device', (select coalesce(jsonb_agg(jsonb_build_array(q.k, q.n) order by q.n desc, q.k), '[]') from (select c.device k, count(distinct c.visitor) n from cur c group by 1) q),
      'os', (select coalesce(jsonb_agg(jsonb_build_array(q.k, q.n) order by q.n desc, q.k), '[]') from (select c.os k, count(distinct c.visitor) n from cur c group by 1) q),
      'browser', (select coalesce(jsonb_agg(jsonb_build_array(q.k, q.n) order by q.n desc, q.k), '[]') from (select c.browser k, count(distinct c.visitor) n from cur c group by 1) q),
      'country', (select coalesce(jsonb_agg(jsonb_build_array(q.k, q.n) order by q.n desc, q.k), '[]') from (select c.country k, count(distinct c.visitor) n from cur c group by 1 order by 2 desc limit 8) q),
      'ref', (select coalesce(jsonb_agg(jsonb_build_array(q.k, q.n) order by q.n desc, q.k), '[]') from (select c.ref k, count(distinct c.visitor) n from cur c where c.starts or c.kind = 'page' group by 1 order by 2 desc limit 8) q),
      'path', (select coalesce(jsonb_agg(jsonb_build_array(q.k, q.n) order by q.n desc, q.k), '[]') from (select c.path k, count(*) n from cur c where c.kind = 'visit' group by 1 order by 2 desc limit 10) q)
    )
  ) into v_out;
  return v_out;
end
$$;

-- ---------- who may call what ----------
revoke all on function stats.new_session(), stats.session_ok(text) from public, anon, authenticated;
revoke all on function public.stats_hit(uuid, text, text, text, text, text, text, text), public.stats_state(),
  public.stats_setup(text), public.stats_login(text), public.stats_logout(text), public.stats_report(text, text, integer)
  from public;
grant execute on function public.stats_hit(uuid, text, text, text, text, text, text, text), public.stats_state(),
  public.stats_setup(text), public.stats_login(text), public.stats_logout(text), public.stats_report(text, text, integer)
  to anon, authenticated;

-- The password is chosen by the owner on visits.html, once, while setup_until has not passed.
-- Forgot it? Run this line again and choose a new one on the page (it also signs every device out):
--   delete from stats.sessions; update stats.owner set pass_hash = null, setup_until = now() + interval '1 day';
insert into stats.owner (one) values (true) on conflict do nothing;
