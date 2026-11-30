-- Keep business setup inside the authenticated shop's first cloud snapshot.
drop function if exists public.create_store_for_current_user(text);

create function public.create_store_for_current_user(p_name text, p_business_type text)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_store_id uuid; v_name text; v_type text;
begin
  if auth.uid() is null then raise exception 'Sign in is required'; end if;
  v_name:=trim(p_name);
  v_type:=lower(trim(p_business_type));
  if length(v_name) not between 1 and 120 then raise exception 'Shop name must be between 1 and 120 characters'; end if;
  if v_type not in ('kirana','clothing','footwear','general') then raise exception 'Choose a supported shop type'; end if;

  insert into public.stores(name) values(v_name) returning id into v_store_id;
  insert into public.store_members(store_id,user_id,role) values(v_store_id,auth.uid(),'owner');
  insert into public.store_settings(store_id) values(v_store_id);
  insert into public.store_states(store_id,state,updated_by)
    values(v_store_id,jsonb_build_object(
      'products','[]'::jsonb,
      'transactions','[]'::jsonb,
      'settings',jsonb_build_object('storeName',v_name,'businessType',v_type,'currency','INR','language','en-IN','voice',true),
      'sampleData',false
    ),auth.uid());
  return v_store_id;
end $$;

revoke all on function public.create_store_for_current_user(text,text) from public, anon;
grant execute on function public.create_store_for_current_user(text,text) to authenticated;
