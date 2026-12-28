-- ============================================================================
-- Kadam Connect — Incremental Security & Realtime Hardening Migration
-- File: supabase/migrations/0002_kadam_connect_hardening.sql
--
-- EXECUTION ORDER: Run AFTER 0001_kadam_connect.sql.
-- STATUS: AUTHORED LOCALLY — NOT EXECUTED AGAINST ANY DATABASE.
--
-- Addresses all Batch 5 audit findings while preserving 0001 unchanged:
--   1. Realtime publication for group_messages, translations, members, requests.
--   2. Deleted message text scrubbed on soft delete (never leaks original_text).
--   3. Immutable message columns enforced via BEFORE UPDATE trigger.
--   4. Removed members cannot erase moderation status ('removed' -> 'left');
--      admins cannot promote to 'owner' or remove other admins.
--   5. Immutable group ownership/metadata locked via BEFORE UPDATE trigger.
--   6. Cross-group report integrity (explicit table-qualified comparison).
--   7. Safe join request resubmission RPC (blocks removed users bypassing moderation).
--   8. Private meeting-place separation table (public.group_places).
--   9. Atomic server-side quota RPC (public.consume_community_voice_quota).
--  10. Minimal opt-in group leaderboard table (public.group_leaderboard_opt_ins).
--  11. Explicit revoke from anon/public across tables & SECURITY DEFINER functions.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Revoke default anon/public access across all community tables
-- ----------------------------------------------------------------------------
revoke all on table public.profiles from anon, public;
revoke all on table public.groups from anon, public;
revoke all on table public.group_members from anon, public;
revoke all on table public.group_join_requests from anon, public;
revoke all on table public.group_messages from anon, public;
revoke all on table public.group_message_translations from anon, public;
revoke all on table public.group_message_reports from anon, public;
revoke all on table public.user_blocks from anon, public;
revoke all on table public.community_voice_usage from anon, public, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Private meeting-place details (separate from discoverable public.groups)
-- ----------------------------------------------------------------------------
create table if not exists public.group_places (
  group_id uuid primary key references public.groups (id) on delete cascade,
  meeting_point text not null default '' check (char_length(meeting_point) <= 200),
  schedule_summary text not null default '' check (char_length(schedule_summary) <= 200),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.group_places enable row level security;
revoke all on table public.group_places from anon, public;

create policy group_places_select_members on public.group_places
  for select to authenticated
  using (public.is_active_group_member(group_places.group_id));

create policy group_places_insert_admin on public.group_places
  for insert to authenticated
  with check (public.is_group_admin(group_places.group_id));

create policy group_places_update_admin on public.group_places
  for update to authenticated
  using (public.is_group_admin(group_places.group_id))
  with check (public.is_group_admin(group_places.group_id));

-- ----------------------------------------------------------------------------
-- 3. Minimal opt-in group leaderboard (disabled by default; prototype data)
--    Stores ONLY explicitly opted-in display name + integer streak count.
--    NEVER stores activity logs, step counts, health data, or virtual plant state.
--    NOTE: streak_days is client-reported in this prototype (not server-verified).
-- ----------------------------------------------------------------------------
create table if not exists public.group_leaderboard_opt_ins (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  streak_days integer not null default 0 check (streak_days between 0 and 3650),
  opted_in boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists idx_group_leaderboard_group_opted
  on public.group_leaderboard_opt_ins (group_id, opted_in, streak_days desc);

alter table public.group_leaderboard_opt_ins enable row level security;
revoke all on table public.group_leaderboard_opt_ins from anon, public;

create policy leaderboard_select_members on public.group_leaderboard_opt_ins
  for select to authenticated
  using (
    public.is_active_group_member(group_leaderboard_opt_ins.group_id)
    and (
      group_leaderboard_opt_ins.opted_in = true
      or group_leaderboard_opt_ins.user_id = auth.uid()
    )
  );

create policy leaderboard_insert_self on public.group_leaderboard_opt_ins
  for insert to authenticated
  with check (
    group_leaderboard_opt_ins.user_id = auth.uid()
    and public.is_active_group_member(group_leaderboard_opt_ins.group_id)
  );

create policy leaderboard_update_self on public.group_leaderboard_opt_ins
  for update to authenticated
  using (
    group_leaderboard_opt_ins.user_id = auth.uid()
    and public.is_active_group_member(group_leaderboard_opt_ins.group_id)
  )
  with check (
    group_leaderboard_opt_ins.user_id = auth.uid()
    and public.is_active_group_member(group_leaderboard_opt_ins.group_id)
  );

create policy leaderboard_delete_self on public.group_leaderboard_opt_ins
  for delete to authenticated
  using (group_leaderboard_opt_ins.user_id = auth.uid());

-- Force server-trusted updated_at and user_id on leaderboard writes.
create or replace function public.tg_guard_leaderboard_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
  else
    new.user_id := old.user_id;
    new.group_id := old.group_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_leaderboard_write on public.group_leaderboard_opt_ins;
create trigger trg_guard_leaderboard_write
  before insert or update on public.group_leaderboard_opt_ins
  for each row execute function public.tg_guard_leaderboard_write();

-- ----------------------------------------------------------------------------
-- 4. Lock immutable group columns (prevent owner_id / is_demo tampering)
-- ----------------------------------------------------------------------------
create or replace function public.tg_guard_group_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id <> old.id
    or new.owner_id <> old.owner_id
    or new.is_demo <> old.is_demo
    or new.created_at <> old.created_at then
    raise exception 'Immutable group columns cannot be modified';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_group_update on public.groups;
create trigger trg_guard_group_update
  before update on public.groups
  for each row execute function public.tg_guard_group_update();

drop policy if exists groups_update_admin on public.groups;
create policy groups_update_admin on public.groups
  for update to authenticated
  using (public.is_group_admin(groups.id))
  with check (public.is_group_admin(groups.id));

-- ----------------------------------------------------------------------------
-- 5. Lock immutable message columns & scrub original_text on soft delete
-- ----------------------------------------------------------------------------
create or replace function public.tg_guard_message_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id <> old.id
    or new.client_msg_id <> old.client_msg_id
    or new.group_id <> old.group_id
    or new.sender_id <> old.sender_id
    or new.source_lang <> old.source_lang
    or new.created_at <> old.created_at then
    raise exception 'Immutable message metadata cannot be modified';
  end if;

  if old.deleted_at is not null then
    raise exception 'Deleted messages cannot be modified';
  end if;

  if new.deleted_at is null then
    raise exception 'Messages may only be soft-deleted';
  end if;

  -- Scrub deleted content permanently and enforce trusted deletion metadata.
  new.original_text := '[deleted]';
  new.deleted_at := now();
  new.deleted_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_guard_message_update on public.group_messages;
create trigger trg_guard_message_update
  before update on public.group_messages
  for each row execute function public.tg_guard_message_update();

-- Allow soft-delete update policy cleanly (trigger enforces column immutability + scrub).
drop policy if exists messages_soft_delete on public.group_messages;
create policy messages_soft_delete on public.group_messages
  for update to authenticated
  using (
    group_messages.deleted_at is null
    and public.is_active_group_member(group_messages.group_id)
    and (
      group_messages.sender_id = auth.uid()
      or public.is_group_admin(group_messages.group_id)
    )
  )
  with check (
    group_messages.deleted_at is not null
    and group_messages.deleted_by = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- 6. Harden group_members transitions (no 'removed' -> 'left' self-overwrite;
--    admins cannot promote to 'owner' or remove other admins)
-- ----------------------------------------------------------------------------
create or replace function public.tg_guard_member_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.group_id <> old.group_id
    or new.user_id <> old.user_id
    or new.joined_at <> old.joined_at then
    raise exception 'Immutable membership identifiers cannot be modified';
  end if;

  -- Owners cannot be downgraded or removed directly.
  if old.role = 'owner' and (new.role <> 'owner' or new.status <> 'active') then
    raise exception 'Cannot downgrade or remove the group owner';
  end if;

  -- Removed members cannot overwrite their moderation status to 'left' or 'active'.
  if old.status = 'removed' and new.status <> 'removed' then
    if not public.is_group_admin(old.group_id) then
      raise exception 'Removed members cannot modify their membership status';
    end if;
  end if;

  -- Only the group owner may change roles or remove another admin.
  if new.role <> old.role and not public.is_group_owner(old.group_id) then
    raise exception 'Only the group owner can change roles';
  end if;
  if old.role = 'admin' and new.status = 'removed' and not public.is_group_owner(old.group_id) then
    raise exception 'Only the group owner can remove an admin';
  end if;

  -- Never allow assigning 'owner' through update.
  if new.role = 'owner' and old.role <> 'owner' then
    raise exception 'Cannot assign owner role via member update';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop policy if exists group_members_leave_or_admin_update on public.group_members;
create policy group_members_leave_or_admin_update on public.group_members
  for update to authenticated
  using (
    (group_members.user_id = auth.uid() and group_members.role <> 'owner' and group_members.status = 'active')
    or (public.is_group_admin(group_members.group_id) and group_members.role = 'member')
    or public.is_group_owner(group_members.group_id)
  )
  with check (
    (group_members.user_id = auth.uid() and group_members.status = 'left' and group_members.role <> 'owner')
    or (public.is_group_admin(group_members.group_id) and group_members.role <> 'owner')
    or public.is_group_owner(group_members.group_id)
  );

-- ----------------------------------------------------------------------------
-- 7. Cross-group report integrity (explicit table-qualified group comparison)
-- ----------------------------------------------------------------------------
drop policy if exists reports_insert_member on public.group_message_reports;
create policy reports_insert_member on public.group_message_reports
  for insert to authenticated
  with check (
    group_message_reports.reporter_id = auth.uid()
    and public.is_active_group_member(group_message_reports.group_id)
    and exists (
      select 1
      from public.group_messages gm
      where gm.id = group_message_reports.message_id
        and gm.group_id = group_message_reports.group_id
        and gm.deleted_at is null
    )
  );

-- ----------------------------------------------------------------------------
-- 8. Safe join-request resubmission RPC (allows retry after 'rejected'/'left',
--    blocks 'removed' users from bypassing moderation without admin action)
-- ----------------------------------------------------------------------------
create or replace function public.request_join_group(p_group_id uuid)
returns public.group_join_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing_member public.group_members;
  v_result public.group_join_requests;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not exists (select 1 from public.groups g where g.id = p_group_id) then
    raise exception 'Group not found';
  end if;

  select * into v_existing_member
    from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_uid;

  if found then
    if v_existing_member.status = 'active' then
      raise exception 'Already an active member';
    end if;
    if v_existing_member.status = 'removed' then
      raise exception 'Membership was removed by an admin';
    end if;
  end if;

  insert into public.group_join_requests (group_id, user_id, status, reviewed_by, reviewed_at)
  values (p_group_id, v_uid, 'pending', null, null)
  on conflict (group_id, user_id) do update
    set status = 'pending',
        reviewed_by = null,
        reviewed_at = null,
        created_at = now()
    where public.group_join_requests.status in ('rejected')
      or (v_existing_member.status = 'left' and public.group_join_requests.status = 'approved')
  returning * into v_result;

  if v_result.id is null then
    select * into v_result
      from public.group_join_requests r
      where r.group_id = p_group_id and r.user_id = v_uid;
  end if;

  return v_result;
end;
$$;

revoke all on function public.request_join_group(uuid) from public, anon;
grant execute on function public.request_join_group(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 9. Atomic server-side quota enforcement RPC (service_role ONLY)
-- ----------------------------------------------------------------------------
create or replace function public.consume_community_voice_quota(
  p_user_id uuid,
  p_ist_date date,
  p_feature text,
  p_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_count integer;
begin
  if p_feature not in ('dictate', 'translate', 'read_aloud') then
    raise exception 'Invalid feature';
  end if;
  if p_limit <= 0 then
    return false;
  end if;

  insert into public.community_voice_usage (user_id, ist_date, feature, count)
  values (p_user_id, p_ist_date, p_feature, 1)
  on conflict (user_id, ist_date, feature) do update
    set count = public.community_voice_usage.count + 1
    where public.community_voice_usage.count < p_limit
  returning count into v_new_count;

  return v_new_count is not null;
end;
$$;

-- Strictly restrict quota RPC and trigger helpers from client execution.
revoke all on function public.consume_community_voice_quota(uuid, date, text, integer) from public, anon, authenticated;
grant execute on function public.consume_community_voice_quota(uuid, date, text, integer) to service_role;

revoke all on function public.tg_guard_leaderboard_write() from public, anon, authenticated;
revoke all on function public.tg_guard_group_update() from public, anon, authenticated;
revoke all on function public.tg_guard_message_update() from public, anon, authenticated;
revoke all on function public.tg_guard_member_role() from public, anon, authenticated;
revoke all on function public.tg_enforce_message_identity() from public, anon, authenticated;
revoke all on function public.tg_invalidate_deleted_translations() from public, anon, authenticated;
revoke all on function public.tg_enroll_group_owner() from public, anon, authenticated;
revoke all on function public.tg_after_group_insert() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 10. Supabase Realtime Publication (idempotent guarded adds)
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_messages'
    ) then
      alter publication supabase_realtime add table public.group_messages;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_message_translations'
    ) then
      alter publication supabase_realtime add table public.group_message_translations;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_members'
    ) then
      alter publication supabase_realtime add table public.group_members;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_join_requests'
    ) then
      alter publication supabase_realtime add table public.group_join_requests;
    end if;
  end if;
end;
$$;
