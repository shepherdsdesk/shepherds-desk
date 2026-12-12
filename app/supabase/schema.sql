-- Shepherd's Desk 4.0 — Supabase 표 만들기
-- Supabase → SQL Editor → New query → 이 파일 전체를 붙여 넣고 [Run] 한 번.
-- 함께 돌봄 같은 기존 프로젝트에 넣어도 됩니다. 표 이름이 모두 sd_ 로 시작해서 서로 겹치지 않습니다.
-- 여러 번 실행해도 안전합니다.

-- 1) 목자의 책상 자료 (사람마다 한 줄: 앱 전체 자료를 통째로 저장)
create table if not exists public.sd_state (
  owner    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  rev      integer     not null default 0,
  state    jsonb,
  saved_at timestamptz not null default now(),
  device   text        not null default ''
);

-- 2) 매일 백업 (30일치 보관)
create table if not exists public.sd_backups (
  owner uuid    not null references auth.users(id) on delete cascade,
  day   date    not null,
  rev   integer not null,
  state jsonb   not null,
  primary key (owner, day)
);

-- 3) 본인 자료만 보이게 (로그인한 사람 = 그 줄의 주인)
alter table public.sd_state   enable row level security;
alter table public.sd_backups enable row level security;

drop policy if exists sd_state_own on public.sd_state;
create policy sd_state_own on public.sd_state
  for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists sd_backups_own on public.sd_backups;
create policy sd_backups_own on public.sd_backups
  for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- 4) 저장: 다른 기기가 먼저 저장했으면 덮어쓰지 않고 '충돌'로 돌려줌 (앱이 합쳐서 다시 저장)
create or replace function public.sd_put(base_rev integer, new_state jsonb, device text default '')
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid   uuid := auth.uid();
  cur   public.sd_state%rowtype;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;

  select * into cur from public.sd_state where owner = uid for update;

  if not found then
    if coalesce(base_rev, 0) <> 0 then
      return jsonb_build_object('conflict', true, 'rev', 0, 'state', null);
    end if;
    insert into public.sd_state(owner, rev, state, saved_at, device) values (uid, 1, new_state, now(), coalesce(sd_put.device, ''));
    return jsonb_build_object('ok', true, 'rev', 1);
  end if;

  if cur.rev <> coalesce(base_rev, -1) then
    return jsonb_build_object('conflict', true, 'rev', cur.rev, 'state', cur.state);
  end if;

  -- 그날 처음 저장할 때 바로 전 자료를 백업하고, 30일 지난 백업은 지움
  if cur.state is not null and not exists (select 1 from public.sd_backups where owner = uid and day = today) then
    insert into public.sd_backups(owner, day, rev, state) values (uid, today, cur.rev, cur.state);
    delete from public.sd_backups where owner = uid and day < today - 30;
  end if;

  update public.sd_state
     set rev = cur.rev + 1, state = new_state, saved_at = now(), device = coalesce(sd_put.device, '')
   where owner = uid;
  return jsonb_build_object('ok', true, 'rev', cur.rev + 1);
end;
$$;

revoke all on function public.sd_put(integer, jsonb, text) from public, anon;
grant execute on function public.sd_put(integer, jsonb, text) to authenticated;

-- 5) 아침 요약 메일이 매일 읽어 가는 작은 표 (깨어 있게 하는 기록)
create table if not exists public.sd_heartbeat (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  last_run timestamptz not null default now(),
  note text not null default ''
);
alter table public.sd_heartbeat enable row level security;
drop policy if exists sd_heartbeat_own on public.sd_heartbeat;
create policy sd_heartbeat_own on public.sd_heartbeat
  for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- 백업에서 되살리기 (필요할 때만, SQL Editor에서):
--   update public.sd_state s set state = b.state, rev = s.rev + 1, saved_at = now(), device = '백업에서 복원'
--     from public.sd_backups b where b.owner = s.owner and b.day = '2026-12-01';
