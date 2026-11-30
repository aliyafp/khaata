create table public.store_states (
  store_id uuid primary key references public.stores(id) on delete cascade,
  state jsonb not null,
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.store_states enable row level security;
create policy "members can read store state" on public.store_states
  for select using (public.is_store_member(store_id));

revoke all on public.store_states from anon, authenticated;
revoke all on function public.is_store_member(uuid) from public, anon;
grant execute on function public.is_store_member(uuid) to authenticated;

grant select on public.stores, public.store_members to authenticated;

create function public.get_my_stores()
returns table(store_id uuid, store_name text, role text)
language sql stable security definer set search_path=public as $$
  select s.id, s.name, m.role
  from public.store_members m
  join public.stores s on s.id=m.store_id
  where m.user_id=auth.uid()
  order by m.created_at asc
$$;

create function public.create_store_for_current_user(p_name text)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_store_id uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'Sign in is required'; end if;
  v_name:=trim(p_name);
  if length(v_name) not between 1 and 120 then raise exception 'Shop name must be between 1 and 120 characters'; end if;

  insert into public.stores(name) values(v_name) returning id into v_store_id;
  insert into public.store_members(store_id,user_id,role) values(v_store_id,auth.uid(),'owner');
  insert into public.store_settings(store_id) values(v_store_id);
  insert into public.store_states(store_id,state,updated_by)
    values(v_store_id,jsonb_build_object(
      'products','[]'::jsonb,
      'transactions','[]'::jsonb,
      'settings',jsonb_build_object('storeName',v_name,'currency','INR','language','en-IN','voice',true),
      'sampleData',false
    ),auth.uid());
  return v_store_id;
end $$;

create function public.get_store_state(p_store_id uuid)
returns table(state jsonb, revision bigint)
language plpgsql security definer set search_path=public as $$
declare v_name text;
begin
  if not public.is_store_member(p_store_id) then raise exception 'Store access denied'; end if;
  select name into v_name from public.stores where id=p_store_id;
  insert into public.store_states(store_id,state,updated_by)
    values(p_store_id,jsonb_build_object(
      'products','[]'::jsonb,
      'transactions','[]'::jsonb,
      'settings',jsonb_build_object('storeName',v_name,'currency','INR','language','en-IN','voice',true),
      'sampleData',false
    ),auth.uid())
    on conflict(store_id) do nothing;
  return query select ss.state,ss.revision from public.store_states ss where ss.store_id=p_store_id;
end $$;

create function public.save_store_state(p_store_id uuid,p_state jsonb,p_expected_revision bigint)
returns bigint language plpgsql security definer set search_path=public as $$
declare v_revision bigint;
begin
  if not public.is_store_member(p_store_id) then raise exception 'Store access denied'; end if;
  if jsonb_typeof(p_state) is distinct from 'object'
    or jsonb_typeof(p_state->'products') is distinct from 'array'
    or jsonb_typeof(p_state->'transactions') is distinct from 'array'
    or jsonb_typeof(p_state->'settings') is distinct from 'object' then
    raise exception 'Store data is invalid';
  end if;
  if octet_length(p_state::text)>2000000 then raise exception 'Store data is too large'; end if;

  update public.store_states
    set state=p_state,revision=revision+1,updated_at=now(),updated_by=auth.uid()
    where store_id=p_store_id and revision=p_expected_revision
    returning revision into v_revision;
  if v_revision is null then
    if not exists(select 1 from public.store_states where store_id=p_store_id) then
      raise exception 'Store data is not initialized';
    end if;
    raise exception 'Store data changed in another session. Reload before saving.' using errcode='40001';
  end if;
  return v_revision;
end $$;

revoke all on function public.get_my_stores() from public, anon;
revoke all on function public.create_store_for_current_user(text) from public, anon;
revoke all on function public.get_store_state(uuid) from public, anon;
revoke all on function public.save_store_state(uuid,jsonb,bigint) from public, anon;
grant execute on function public.get_my_stores() to authenticated;
grant execute on function public.create_store_for_current_user(text) to authenticated;
grant execute on function public.get_store_state(uuid) to authenticated;
grant execute on function public.save_store_state(uuid,jsonb,bigint) to authenticated;
