-- CVs saved to an account. Each row is one CV, owned by one signed-in user.
-- The real project has automatic API access turned off, so every right is granted here,
-- explicitly, to signed-in users only. Visitors who are not signed in get nothing.

create table public.cvs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The id the CV already has in the browser.
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  -- The name given in "My CVs"; empty means "named after the person".
  name text not null default '' check (char_length(name) <= 300),
  -- The same envelope as the JSON export: { app, schemaVersion, cv }.
  -- coalesce: a check that comes out NULL (a missing key) would otherwise pass.
  data jsonb not null check (coalesce(
    jsonb_typeof(data) = 'object'
    and data ->> 'app' = 'cv-builder'
    and jsonb_typeof(data -> 'schemaVersion') = 'number'
    and jsonb_typeof(data -> 'cv') = 'object'
    -- About 1 MB: a full CV with the largest photo the app allows is well under this.
    and octet_length(data::text) <= 1000000,
    false
  )),
  -- Goes up by one with every change, so two devices never overwrite each other unseen.
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

comment on table public.cvs is 'CVs saved to an account. Only their owner can read or change them.';

alter table public.cvs enable row level security;

-- Wrapped in a select so it is evaluated once per query, not once per row.
create policy "Owners read their CVs" on public.cvs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners add their CVs" on public.cvs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners change their CVs" on public.cvs
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners delete their CVs" on public.cvs
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on table public.cvs from public, anon, authenticated;
grant select, delete on table public.cvs to authenticated;
-- The owner, the dates and the version are set by the database, never by the browser.
grant insert (id, name, data) on table public.cvs to authenticated;
grant update (name, data) on table public.cvs to authenticated;

-- Functions live in a schema the API does not expose.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- At most 20 CVs per account.
create function private.cvs_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.cvs where user_id = new.user_id) >= 20 then
    raise exception 'Too many CVs in this account (20 at most).' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Each change raises the version and the date. The id and the owner never change.
create function private.cvs_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.id <> old.id then
    raise exception 'The owner and the id of a CV cannot change.' using errcode = 'check_violation';
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  new.created_at := old.created_at;
  return new;
end;
$$;

revoke all on function private.cvs_limit() from public, anon, authenticated;
revoke all on function private.cvs_touch() from public, anon, authenticated;

create trigger cvs_limit before insert on public.cvs for each row execute function private.cvs_limit();
create trigger cvs_touch before update on public.cvs for each row execute function private.cvs_touch();

-- The auth server keeps an audit log of sign-ups, sign-ins, sign-outs and deletions, with the
-- email address. It is not linked to the account, so it would outlive it: it is deleted with it.
create function private.forget_audit_entries(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.audit_log_entries
  where payload ->> 'actor_id' = uid::text or payload -> 'traits' ->> 'user_id' = uid::text;
end;
$$;

revoke all on function private.forget_audit_entries(uuid) from public, anon, authenticated;

-- Called by the delete-account function, with the service key only, once the account is gone
-- (the auth server writes one last entry when it deletes an account).
create function public.forget_deleted_account(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where id = uid) then
    raise exception 'The account still exists.' using errcode = 'check_violation';
  end if;
  perform private.forget_audit_entries(uid);
end;
$$;

revoke all on function public.forget_deleted_account(uuid) from public, anon, authenticated;
grant execute on function public.forget_deleted_account(uuid) to service_role;

-- Accounts unused for 24 months are deleted with their CVs (the CVs go with the account through
-- "on delete cascade") and their audit log entries. Last use is the latest of: sign-in, session
-- refresh (the app refreshes it while open) and CV change. Scheduling it is a separate step, see
-- supabase/README.md.
create function private.delete_inactive_accounts(older_than interval default interval '24 months')
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  removed uuid[];
  uid uuid;
begin
  with last_use as (
    select u.id,
      greatest(
        u.created_at,
        u.last_sign_in_at,
        (select max(coalesce(s.refreshed_at, s.updated_at, s.created_at)) from auth.sessions s where s.user_id = u.id),
        (select max(c.updated_at) from public.cvs c where c.user_id = u.id)
      ) as at
    from auth.users u
  ), gone as (
    delete from auth.users u using last_use l
    where l.id = u.id and l.at < now() - older_than
    returning u.id
  )
  select coalesce(array_agg(id), '{}') into removed from gone;
  foreach uid in array removed loop
    perform private.forget_audit_entries(uid);
  end loop;
  return cardinality(removed);
end;
$$;

revoke all on function private.delete_inactive_accounts(interval) from public, anon, authenticated;
