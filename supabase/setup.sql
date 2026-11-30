-- Khaata setup for a NEW Supabase project.
-- Paste this entire file into the Supabase SQL Editor and run it once.
-- It includes migrations 001, 002, and 003 in order. Do not run on a project where they already ran.


-- =====================================================================
-- BEGIN supabase\migrations\202611300001_initial_schema.sql
-- =====================================================================

create extension if not exists pgcrypto;

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  currency text not null default 'INR' check (currency = 'INR'),
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);
create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  created_at timestamptz not null default now(),
  primary key (store_id,user_id)
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 160),
  category text not null default 'Other', collection text not null default '', description text not null default '',
  unit text not null default 'piece', archived boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id,store_id)
);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(), store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null, size text not null default '', colour text not null default '', design text not null default '',
  quantity integer not null default 0 check (quantity >= 0), average_cost_paise bigint not null default 0 check (average_cost_paise >= 0),
  selling_price_paise bigint not null default 0 check (selling_price_paise >= 0), low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now(),
  foreign key (product_id,store_id) references public.products(id,store_id), unique (id,store_id)
);
create table public.purchases (
  id uuid primary key default gen_random_uuid(), store_id uuid not null references public.stores(id) on delete cascade,
  idempotency_key uuid not null, status text not null default 'completed' check (status in ('completed','reversed')),
  occurred_at timestamptz not null default now(), total_paise bigint not null check (total_paise >= 0), supplier_name text, note text,
  created_by uuid not null default auth.uid() references auth.users(id), unique (store_id,idempotency_key), unique (id,store_id)
);
create table public.purchase_items (
  id uuid primary key default gen_random_uuid(), store_id uuid not null, purchase_id uuid not null, variant_id uuid not null,
  product_name text not null, variant_label text not null default '', quantity integer not null check (quantity > 0),
  unit_cost_paise bigint not null check (unit_cost_paise >= 0), line_total_paise bigint not null check (line_total_paise >= 0),
  foreign key (purchase_id,store_id) references public.purchases(id,store_id),
  foreign key (variant_id,store_id) references public.product_variants(id,store_id)
);
create table public.sales (
  id uuid primary key default gen_random_uuid(), store_id uuid not null references public.stores(id) on delete cascade,
  idempotency_key uuid not null, status text not null default 'completed' check (status in ('completed','reversed')),
  occurred_at timestamptz not null default now(), total_paise bigint not null check (total_paise >= 0), note text,
  created_by uuid not null default auth.uid() references auth.users(id), unique (store_id,idempotency_key), unique (id,store_id)
);
create table public.sale_items (
  id uuid primary key default gen_random_uuid(), store_id uuid not null, sale_id uuid not null, variant_id uuid not null,
  product_name text not null, variant_label text not null default '', quantity integer not null check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0), unit_cost_paise bigint not null check (unit_cost_paise >= 0),
  line_total_paise bigint not null check (line_total_paise >= 0),
  foreign key (sale_id,store_id) references public.sales(id,store_id),
  foreign key (variant_id,store_id) references public.product_variants(id,store_id), unique (id,store_id)
);
create table public.returns (
  id uuid primary key default gen_random_uuid(), store_id uuid not null references public.stores(id) on delete cascade,
  sale_id uuid not null, idempotency_key uuid not null, total_paise bigint not null check (total_paise >= 0),
  occurred_at timestamptz not null default now(), note text, created_by uuid not null default auth.uid() references auth.users(id),
  foreign key (sale_id,store_id) references public.sales(id,store_id), unique (store_id,idempotency_key), unique (id,store_id)
);
create table public.return_items (
  id uuid primary key default gen_random_uuid(), store_id uuid not null, return_id uuid not null, sale_item_id uuid not null,
  variant_id uuid not null, product_name text not null, variant_label text not null default '', quantity integer not null check (quantity > 0),
  refund_unit_paise bigint not null check (refund_unit_paise >= 0), unit_cost_paise bigint not null check (unit_cost_paise >= 0),
  line_total_paise bigint not null check (line_total_paise >= 0), restocked boolean not null default true,
  foreign key (return_id,store_id) references public.returns(id,store_id),
  foreign key (sale_item_id,store_id) references public.sale_items(id,store_id),
  foreign key (variant_id,store_id) references public.product_variants(id,store_id)
);
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(), store_id uuid not null references public.stores(id) on delete cascade,
  variant_id uuid not null, movement_type text not null check (movement_type in ('purchase','sale','adjustment','return','reversal')),
  quantity_delta integer not null check (quantity_delta <> 0), unit_cost_paise bigint not null default 0 check (unit_cost_paise >= 0),
  source_id uuid, note text, created_at timestamptz not null default now(), created_by uuid not null default auth.uid() references auth.users(id),
  foreign key (variant_id,store_id) references public.product_variants(id,store_id)
);
create table public.store_settings (
  store_id uuid primary key references public.stores(id) on delete cascade,
  preferred_language text not null default 'en-IN', spoken_replies boolean not null default true,
  updated_at timestamptz not null default now()
);
create index products_store_idx on public.products(store_id) where archived=false;
create index variants_store_product_idx on public.product_variants(store_id,product_id);
create index purchases_store_date_idx on public.purchases(store_id,occurred_at desc);
create index sales_store_date_idx on public.sales(store_id,occurred_at desc);
create index returns_store_date_idx on public.returns(store_id,occurred_at desc);
create index movements_store_variant_date_idx on public.stock_movements(store_id,variant_id,created_at desc);

create function public.is_store_member(target uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.store_members m where m.store_id=target and m.user_id=auth.uid())
$$;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.returns enable row level security;
alter table public.return_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.store_settings enable row level security;
create policy "members read stores" on public.stores for select using (public.is_store_member(id));
create policy "owners manage stores" on public.stores for update using (exists(select 1 from public.store_members m where m.store_id=id and m.user_id=auth.uid() and m.role='owner')) with check (public.is_store_member(id));
create policy "members read membership" on public.store_members for select using (public.is_store_member(store_id));
create policy "members manage products" on public.products for all using (public.is_store_member(store_id)) with check (public.is_store_member(store_id));
create policy "members read variants" on public.product_variants for select using (public.is_store_member(store_id));
create policy "members add variants" on public.product_variants for insert with check (public.is_store_member(store_id));
create policy "members edit variant details" on public.product_variants for update using (public.is_store_member(store_id)) with check (public.is_store_member(store_id));
create policy "members read purchases" on public.purchases for select using (public.is_store_member(store_id));
create policy "members read purchase items" on public.purchase_items for select using (public.is_store_member(store_id));
create policy "members read sales" on public.sales for select using (public.is_store_member(store_id));
create policy "members read sale items" on public.sale_items for select using (public.is_store_member(store_id));
create policy "members read returns" on public.returns for select using (public.is_store_member(store_id));
create policy "members read return items" on public.return_items for select using (public.is_store_member(store_id));
create policy "members read movements" on public.stock_movements for select using (public.is_store_member(store_id));
create policy "members manage settings" on public.store_settings for all using (public.is_store_member(store_id)) with check (public.is_store_member(store_id));

-- Use this function for purchase + stock changes so the entire operation commits or rolls back.
revoke update(quantity,average_cost_paise) on public.product_variants from authenticated;
grant update(selling_price_paise,low_stock_threshold,size,colour,design,updated_at) on public.product_variants to authenticated;
create function public.record_purchase(p_store_id uuid, p_variant_id uuid, p_quantity integer, p_unit_cost_paise bigint, p_idempotency_key uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_product_name text; v_label text; v_old_qty integer; v_old_cost bigint; v_total bigint;
begin
  if not public.is_store_member(p_store_id) then raise exception 'Store access denied'; end if;
  if p_quantity<=0 or p_unit_cost_paise<0 then raise exception 'Quantity and cost are invalid'; end if;
  select id into v_id from public.purchases where store_id=p_store_id and idempotency_key=p_idempotency_key;
  if v_id is not null then return v_id; end if;
  select p.name,concat_ws(' · ',nullif(v.size,''),nullif(v.colour,'')),v.quantity,v.average_cost_paise into v_product_name,v_label,v_old_qty,v_old_cost
  from public.product_variants v join public.products p on p.id=v.product_id and p.store_id=v.store_id
  where v.id=p_variant_id and v.store_id=p_store_id and not p.archived for update of v;
  if not found then raise exception 'Product variant not found'; end if;
  v_total:=p_quantity*p_unit_cost_paise;
  insert into public.purchases(store_id,idempotency_key,total_paise,note) values(p_store_id,p_idempotency_key,v_total,p_note) returning id into v_id;
  insert into public.purchase_items(store_id,purchase_id,variant_id,product_name,variant_label,quantity,unit_cost_paise,line_total_paise)
    values(p_store_id,v_id,p_variant_id,v_product_name,v_label,p_quantity,p_unit_cost_paise,v_total);
  update public.product_variants set quantity=v_old_qty+p_quantity,
    average_cost_paise=round((v_old_qty::numeric*v_old_cost+p_quantity::numeric*p_unit_cost_paise)/(v_old_qty+p_quantity)),updated_at=now()
    where id=p_variant_id and store_id=p_store_id;
  insert into public.stock_movements(store_id,variant_id,movement_type,quantity_delta,unit_cost_paise,source_id,note)
    values(p_store_id,p_variant_id,'purchase',p_quantity,p_unit_cost_paise,v_id,p_note);
  return v_id;
end $$;

-- Sale locks the variant row, validates available quantity and captures the cost at sale time.
create function public.record_sale(p_store_id uuid, p_variant_id uuid, p_quantity integer, p_unit_price_paise bigint, p_idempotency_key uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_product_name text; v_label text; v_qty integer; v_cost bigint; v_total bigint;
begin
  if not public.is_store_member(p_store_id) then raise exception 'Store access denied'; end if;
  if p_quantity<=0 or p_unit_price_paise<0 then raise exception 'Quantity and price are invalid'; end if;
  select id into v_id from public.sales where store_id=p_store_id and idempotency_key=p_idempotency_key;
  if v_id is not null then return v_id; end if;
  select p.name,concat_ws(' · ',nullif(v.size,''),nullif(v.colour,'')),v.quantity,v.average_cost_paise into v_product_name,v_label,v_qty,v_cost
  from public.product_variants v join public.products p on p.id=v.product_id and p.store_id=v.store_id
  where v.id=p_variant_id and v.store_id=p_store_id and not p.archived for update of v;
  if not found then raise exception 'Product variant not found'; end if;
  if v_qty<p_quantity then raise exception 'Insufficient stock'; end if;
  v_total:=p_quantity*p_unit_price_paise;
  insert into public.sales(store_id,idempotency_key,total_paise,note) values(p_store_id,p_idempotency_key,v_total,p_note) returning id into v_id;
  insert into public.sale_items(store_id,sale_id,variant_id,product_name,variant_label,quantity,unit_price_paise,unit_cost_paise,line_total_paise)
    values(p_store_id,v_id,p_variant_id,v_product_name,v_label,p_quantity,p_unit_price_paise,v_cost,v_total);
  update public.product_variants set quantity=v_qty-p_quantity,updated_at=now() where id=p_variant_id and store_id=p_store_id;
  insert into public.stock_movements(store_id,variant_id,movement_type,quantity_delta,unit_cost_paise,source_id,note)
    values(p_store_id,p_variant_id,'sale',-p_quantity,v_cost,v_id,p_note);
  return v_id;
end $$;
revoke all on function public.record_purchase(uuid,uuid,integer,bigint,uuid,text) from public;
revoke all on function public.record_sale(uuid,uuid,integer,bigint,uuid,text) from public;
grant execute on function public.record_purchase(uuid,uuid,integer,bigint,uuid,text) to authenticated;
grant execute on function public.record_sale(uuid,uuid,integer,bigint,uuid,text) to authenticated;

-- Returns reference the original sold line. Optional restocking adjusts quantity and average cost atomically.
create function public.record_return(p_store_id uuid, p_sale_id uuid, p_sale_item_id uuid, p_quantity integer,
  p_refund_unit_paise bigint, p_restock boolean, p_idempotency_key uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_variant_id uuid; v_product_name text; v_label text; v_sold_qty integer; v_cost bigint;
  v_stock_qty integer; v_stock_cost bigint; v_already_returned integer; v_total bigint;
begin
  if not public.is_store_member(p_store_id) then raise exception 'Store access denied'; end if;
  if p_quantity<=0 or p_refund_unit_paise<0 then raise exception 'Quantity and refund are invalid'; end if;
  select id into v_id from public.returns where store_id=p_store_id and idempotency_key=p_idempotency_key;
  if v_id is not null then return v_id; end if;
  select si.variant_id,si.product_name,si.variant_label,si.quantity,si.unit_cost_paise,v.quantity,v.average_cost_paise
    into v_variant_id,v_product_name,v_label,v_sold_qty,v_cost,v_stock_qty,v_stock_cost
    from public.sale_items si join public.sales s on s.id=si.sale_id and s.store_id=si.store_id
    join public.product_variants v on v.id=si.variant_id and v.store_id=si.store_id
    where si.id=p_sale_item_id and si.sale_id=p_sale_id and si.store_id=p_store_id and s.status='completed'
    for update of si,v;
  if not found then raise exception 'Original sale item not found'; end if;
  select coalesce(sum(ri.quantity),0) into v_already_returned from public.return_items ri
    join public.returns r on r.id=ri.return_id and r.store_id=ri.store_id
    where ri.sale_item_id=p_sale_item_id and ri.store_id=p_store_id;
  if p_quantity+v_already_returned>v_sold_qty then raise exception 'Return quantity exceeds the quantity sold'; end if;
  v_total:=p_quantity*p_refund_unit_paise;
  insert into public.returns(store_id,sale_id,idempotency_key,total_paise,note)
    values(p_store_id,p_sale_id,p_idempotency_key,v_total,p_note) returning id into v_id;
  insert into public.return_items(store_id,return_id,sale_item_id,variant_id,product_name,variant_label,quantity,
    refund_unit_paise,unit_cost_paise,line_total_paise,restocked)
    values(p_store_id,v_id,p_sale_item_id,v_variant_id,v_product_name,v_label,p_quantity,p_refund_unit_paise,v_cost,v_total,p_restock);
  if p_restock then
    update public.product_variants set quantity=v_stock_qty+p_quantity,
      average_cost_paise=round((v_stock_qty::numeric*v_stock_cost+p_quantity::numeric*v_cost)/(v_stock_qty+p_quantity)),updated_at=now()
      where id=v_variant_id and store_id=p_store_id;
    insert into public.stock_movements(store_id,variant_id,movement_type,quantity_delta,unit_cost_paise,source_id,note)
      values(p_store_id,v_variant_id,'return',p_quantity,v_cost,v_id,p_note);
  end if;
  return v_id;
end $$;
revoke all on function public.record_return(uuid,uuid,uuid,integer,bigint,boolean,uuid,text) from public;
grant execute on function public.record_return(uuid,uuid,uuid,integer,bigint,boolean,uuid,text) to authenticated;



-- =====================================================================
-- BEGIN supabase\migrations\202611300002_auth_and_store_state.sql
-- =====================================================================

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



-- =====================================================================
-- BEGIN supabase\migrations\202611300003_shop_type_onboarding.sql
-- =====================================================================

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

