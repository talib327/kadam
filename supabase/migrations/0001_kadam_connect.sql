-- ============================================================================
-- Kadam Connect — Version-Controlled Supabase Schema & Row Level Security
-- File: supabase/migrations/0001_kadam_connect.sql
--
-- STATUS: AUTHORED LOCALLY — NOT EXECUTED AGAINST ANY DATABASE.
-- RLS policies and triggers MUST be tested against an isolated Postgres /
-- Supabase instance (two authenticated members, a removed member, an admin,
-- an owner, and an outsider) before any production rollout.
--
-- SCOPE NOTE:
-- - Personal fitness diary (kadam.v1: activity logs, streaks, virtual plant)
--   remains local on-device and is intentionally NOT migrated here.
-- - Requires Supabase Anonymous Auth (or linked account) for auth.uid().
-- - NEVER expose SUPABASE_SERVICE_ROLE_KEY to browser code.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Profiles (private to owner; first name shared via restricted RPC only)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  preferred_lang text not null check (preferred_lang in ('en','hi','kn','bn','ta','te','mr','gu','ml','pa','or')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Groups
-- ----------------------------------------------------------------------------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  description text not null default '' check (char_length(description) <= 300),
  activity text not null check (activity in ('walk','yoga','badminton','table_tennis','cycling','other')),
  locality text not null check (char_length(btrim(locality)) between 2 and 80),
  preferred_lang text not null check (preferred_lang in ('en','hi','kn','bn','ta','te','mr','gu','ml','pa','or')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_groups_locality_activity on public.groups (locality, activity);

-- ----------------------------------------------------------------------------
-- 3. Group Memberships (source of truth for private discussion access)
-- ----------------------------------------------------------------------------
create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  status text not null default 'active' check (status in ('active','removed','left')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists idx_group_members_user_status on public.group_members (user_id, status);
create index if not exists idx_group_members_group_status on public.group_members (group_id, status);

-- ----------------------------------------------------------------------------
-- 4. Join Requests
-- ----------------------------------------------------------------------------
create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  unique (group_id, user_id)
);

create index if not exists idx_join_requests_group_status on public.group_join_requests (group_id, status);

-- ----------------------------------------------------------------------------
-- 5. Group Messages (idempotent client_msg_id + server-trusted timestamps)
-- ----------------------------------------------------------------------------
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  client_msg_id uuid not null,
  group_id uuid not null references public.groups (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  original_text text not null check (char_length(btrim(original_text)) between 1 and 500),
  source_lang text not null check (source_lang in ('en','hi','kn','bn','ta','te','mr','gu','ml','pa','or')),
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (group_id, sender_id, client_msg_id)
);

create index if not exists idx_group_messages_group_created on public.group_messages (group_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 6. Cached Message Translations (invalidated automatically on soft delete)
-- ----------------------------------------------------------------------------
create table if not exists public.group_message_translations (
  message_id uuid not null references public.group_messages (id) on delete cascade,
  target_lang text not null check (target_lang in ('en','hi','kn','bn','ta','te','mr','gu','ml','pa','or')),
  translated_text text not null check (char_length(btrim(translated_text)) between 1 and 1500),
  provider_model text not null check (provider_model in ('mayura:v1','sarvam-translate:v1','mock')),
  is_pivot boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (message_id, target_lang)
);

-- ----------------------------------------------------------------------------
-- 7. Moderation Reports & Blocks
-- ----------------------------------------------------------------------------
create table if not exists public.group_message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.group_messages (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 200),
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (blocker_id <> blocked_id),
  primary key (blocker_id, blocked_id)
);

-- ----------------------------------------------------------------------------
-- 8. Server-only Community Voice / Translation Usage Quotas
-- ----------------------------------------------------------------------------
create table if not exists public.community_voice_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  ist_date date not null,
  feature text not null check (feature in ('dictate','translate','read_aloud')),
  count integer not null default 0 check (count >= 0),
  primary key (user_id, ist_date, feature)
);

-- ============================================================================
-- Helper Functions (SECURITY DEFINER with locked search_path)
-- ============================================================================

create or replace function public.is_active_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.status = 'active'
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.status = 'active'
      and gm.role in ('owner','admin')
  );
$$;

create or replace function public.is_group_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.status = 'active'
      and gm.role = 'owner'
  );
$$;

-- Exposes ONLY display_name + role + status to active co-members (never leaks profiles rows).
create or replace function public.get_group_member_names(p_group_id uuid)
returns table (user_id uuid, display_name text, role text, status text)
language sql
stable
security definer
set search_path = public
as $$
  select gm.user_id, coalesce(p.display_name, 'Member'), gm.role, gm.status
  from public.group_members gm
  left join public.profiles p on p.id = gm.user_id
  where gm.group_id = p_group_id
    and gm.status = 'active'
    and public.is_active_group_member(p_group_id);
$$;

revoke all on function public.is_active_group_member(uuid) from public;
revoke all on function public.is_group_admin(uuid) from public;
revoke all on function public.is_group_owner(uuid) from public;
revoke all on function public.get_group_member_names(uuid) from public;

grant execute on function public.is_active_group_member(uuid) to authenticated;
grant execute on function public.is_group_admin(uuid) to authenticated;
grant execute on function public.is_group_owner(uuid) to authenticated;
grant execute on function public.get_group_member_names(uuid) to authenticated;

-- ============================================================================
-- Integrity & Anti-Spoofing Triggers
-- ============================================================================

create or replace function public.tg_enforce_message_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Never trust client-provided sender_id or created_at.
  new.sender_id := auth.uid();
  new.created_at := now();
  new.deleted_at := null;
  new.deleted_by := null;
  return new;
end;
$$;

drop trigger if exists trg_enforce_message_identity on public.group_messages;
create trigger trg_enforce_message_identity
  before insert on public.group_messages
  for each row execute function public.tg_enforce_message_identity();

-- Delete cached translations immediately when a message is soft-deleted.
create or replace function public.tg_invalidate_deleted_translations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.group_message_translations where message_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_invalidate_deleted_translations on public.group_messages;
create trigger trg_invalidate_deleted_translations
  after update of deleted_at on public.group_messages
  for each row execute function public.tg_invalidate_deleted_translations();

-- Prevent unauthorized role escalation and auto-enroll owner on group creation.
create or replace function public.tg_enroll_group_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.owner_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_set_group_owner on public.groups;
create trigger trg_set_group_owner
  before insert on public.groups
  for each row execute function public.tg_enroll_group_owner();

create or replace function public.tg_after_group_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role, status)
  values (new.id, new.owner_id, 'owner', 'active')
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_after_group_insert on public.groups;
create trigger trg_after_group_insert
  after insert on public.groups
  for each row execute function public.tg_after_group_insert();

create or replace function public.tg_guard_member_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Nobody may promote themselves or downgrade an owner without owner rights.
  if old.role = 'owner' and new.role <> 'owner' then
    raise exception 'Cannot change owner role directly';
  end if;
  if new.role <> old.role and not public.is_group_owner(old.group_id) then
    raise exception 'Only the group owner can change roles';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_member_role on public.group_members;
create trigger trg_guard_member_role
  before update on public.group_members
  for each row execute function public.tg_guard_member_role();

-- Atomic approval RPC for owners/admins.
create or replace function public.review_join_request(p_request_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req record;
begin
  if p_decision not in ('approved','rejected') then
    raise exception 'Invalid decision';
  end if;
  select * into v_req from public.group_join_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;
  if not public.is_group_admin(v_req.group_id) then
    raise exception 'Forbidden';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Request already reviewed';
  end if;
  update public.group_join_requests
    set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_request_id;
  if p_decision = 'approved' then
    insert into public.group_members (group_id, user_id, role, status)
    values (v_req.group_id, v_req.user_id, 'member', 'active')
    on conflict (group_id, user_id) do update
      set status = 'active', updated_at = now();
  end if;
end;
$$;

revoke all on function public.review_join_request(uuid, text) from public;
grant execute on function public.review_join_request(uuid, text) to authenticated;

-- ============================================================================
-- Row Level Security Policies
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_join_requests enable row level security;
alter table public.group_messages enable row level security;
alter table public.group_message_translations enable row level security;
alter table public.group_message_reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.community_voice_usage enable row level security;

-- Profiles: strictly private to owner.
create policy profiles_owner_select on public.profiles
  for select using (id = auth.uid());
create policy profiles_owner_insert on public.profiles
  for insert with check (id = auth.uid());
create policy profiles_owner_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Groups: authenticated discovery (metadata only; messages remain private).
create policy groups_read_authenticated on public.groups
  for select to authenticated using (true);
create policy groups_insert_self on public.groups
  for insert to authenticated with check (auth.uid() is not null);
create policy groups_update_admin on public.groups
  for update to authenticated using (public.is_group_admin(id));
create policy groups_delete_owner on public.groups
  for delete to authenticated using (public.is_group_owner(id));

-- Memberships: see self or active co-members; leave self; admin removes non-owners.
create policy group_members_read on public.group_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_active_group_member(group_id));
create policy group_members_leave_or_admin_update on public.group_members
  for update to authenticated
  using (
    (user_id = auth.uid() and role <> 'owner')
    or (public.is_group_admin(group_id) and role <> 'owner')
    or public.is_group_owner(group_id)
  )
  with check (
    (user_id = auth.uid() and status = 'left' and role <> 'owner')
    or (public.is_group_admin(group_id) and role <> 'owner')
    or public.is_group_owner(group_id)
  );

-- Join requests: requester sees own; admins see group requests.
create policy join_requests_select on public.group_join_requests
  for select to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id));
create policy join_requests_insert_self on public.group_join_requests
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

-- Messages: active approved members ONLY (removed/left/outsiders denied).
create policy messages_read_members on public.group_messages
  for select to authenticated
  using (public.is_active_group_member(group_id));
create policy messages_insert_members on public.group_messages
  for insert to authenticated
  with check (public.is_active_group_member(group_id));
-- Soft-delete allowed for sender (own message) or group admin/owner.
create policy messages_soft_delete on public.group_messages
  for update to authenticated
  using (
    public.is_active_group_member(group_id)
    and (sender_id = auth.uid() or public.is_group_admin(group_id))
  )
  with check (
    deleted_at is not null
    and deleted_by = auth.uid()
  );

-- Translations: readable only by active members of the owning group AND non-deleted messages.
-- Inserts are performed exclusively by server-side authorized route (service_role).
create policy translations_read_members on public.group_message_translations
  for select to authenticated
  using (
    exists (
      select 1
      from public.group_messages gm
      where gm.id = message_id
        and gm.deleted_at is null
        and public.is_active_group_member(gm.group_id)
    )
  );

-- Reports: reporter can insert for active group message & view own reports; admins see group reports.
create policy reports_insert_member on public.group_message_reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and public.is_active_group_member(group_id)
  );
create policy reports_select on public.group_message_reports
  for select to authenticated
  using (reporter_id = auth.uid() or public.is_group_admin(group_id));

-- Blocks: strictly private to blocker.
create policy blocks_owner_all on public.user_blocks
  for all to authenticated
  using (blocker_id = auth.uid())
  with check (blocker_id = auth.uid());

-- Usage quotas: NO client policies -> service_role only.
