-- Private auction directory; ownership is provisioned separately, never by clients.
create table public.auction_access (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.auction_access enable row level security;
revoke all on public.auction_access from public, anon, authenticated;
grant select on public.auction_access to authenticated;

create function private.can_access_auctions() returns boolean
language sql stable security definer set search_path = '' as $$
 select (select auth.uid()) is not null
 and coalesce((select auth.jwt())->'app_metadata'->>'provider' = 'google', false)
 and coalesce((select auth.jwt())->'amr' @> '[{"method":"oauth"}]'::jsonb, false)
 and (select auth.jwt())->>'client_id' is null
 and exists (
   select 1 from public.auction_access a
   join public.profiles p on p.id=a.user_id
   join auth.users u on u.id=a.user_id
   join auth.identities i on i.user_id=u.id and i.provider='google'
   where a.user_id=(select auth.uid()) and p.status='active'
     and not u.is_anonymous and u.deleted_at is null
     and (u.banned_until is null or u.banned_until<=now())
     and u.email_confirmed_at is not null
     and lower(i.identity_data->>'email')=lower(u.email)
     and i.identity_data->>'email_verified'='true'
     and not exists (select 1 from auth.identities other where other.user_id=u.id and other.provider<>'google')
 )
 and exists (
   select 1 from auth.sessions s
   where s.id=case when (select auth.jwt())->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then ((select auth.jwt())->>'session_id')::uuid else null end
     and s.user_id=(select auth.uid()) and s.oauth_client_id is null
     and (s.not_after is null or s.not_after>now())
 );
$$;
revoke all on function private.can_access_auctions() from public, anon, authenticated;
grant execute on function private.can_access_auctions() to authenticated;
create policy "Owner can verify access" on public.auction_access for select to authenticated
 using (user_id=(select auth.uid()) and (select private.can_access_auctions()));

create table public.auctions (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 1 and 200),
 website text not null unique check (website ~ '^https://[^[:space:]]+$'),
 description text not null default '',
 location text,
 created_at timestamptz not null default now()
);
alter table public.auctions enable row level security;
revoke all on public.auctions from public, anon, authenticated;
grant select on public.auctions to authenticated;
create policy "Owner can read approved auctions" on public.auctions for select to authenticated
 using ((select private.can_access_auctions()));
