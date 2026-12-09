create table if not exists public.outlet_admins (
    user_id uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

alter table public.outlet_produtos
    add column if not exists peso_kg numeric(8,3),
    add column if not exists comprimento_cm numeric(8,2),
    add column if not exists largura_cm numeric(8,2),
    add column if not exists altura_cm numeric(8,2);

create table if not exists public.outlet_integration_secrets (
    provider text primary key check (provider in ('mercadopago', 'melhor_envio', 'melhor_envio_oauth')),
    encrypted_value text not null,
    metadata jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now()
);

create table if not exists public.outlet_oauth_states (
    state_hash text primary key,
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
);

create table if not exists public.outlet_pedidos_online (
    id uuid primary key default gen_random_uuid(),
    created_at timestamptz not null default now(),
    cliente_nome text not null,
    cliente_telefone text not null,
    cliente_email text not null,
    cliente_documento text not null,
    endereco_entrega jsonb not null,
    itens jsonb not null,
    total numeric(12,2) not null check (total >= 0),
    frete_escolhido jsonb not null,
    status text not null default 'pending_payment',
    payment_status text not null default 'pending',
    payment_id text,
    preference_id text,
    external_reference text not null unique,
    shipping_status text not null default 'not_started',
    shipping_cart_id text,
    shipping_label_id text,
    shipping_payload jsonb not null default '{}'::jsonb,
    label_url text,
    updated_at timestamptz not null default now()
);

alter table public.outlet_pedidos_online
    add column if not exists created_at timestamptz not null default now(),
    add column if not exists cliente_nome text,
    add column if not exists cliente_telefone text,
    add column if not exists cliente_email text,
    add column if not exists cliente_documento text,
    add column if not exists endereco_entrega jsonb,
    add column if not exists itens jsonb,
    add column if not exists total numeric(12,2),
    add column if not exists frete_escolhido jsonb,
    add column if not exists status text not null default 'pending_payment',
    add column if not exists payment_status text not null default 'pending',
    add column if not exists payment_id text,
    add column if not exists preference_id text,
    add column if not exists external_reference text,
    add column if not exists shipping_status text not null default 'not_started',
    add column if not exists shipping_cart_id text,
    add column if not exists shipping_label_id text,
    add column if not exists shipping_payload jsonb not null default '{}'::jsonb,
    add column if not exists label_url text,
    add column if not exists updated_at timestamptz not null default now();

alter table public.outlet_admins enable row level security;
alter table public.outlet_integration_secrets enable row level security;
alter table public.outlet_oauth_states enable row level security;
alter table public.outlet_pedidos_online enable row level security;

do $$
declare
    existing_policy record;
begin
    for existing_policy in
        select schemaname, tablename, policyname
        from pg_policies
        where schemaname = 'public'
          and tablename in ('outlet_admins', 'outlet_pedidos_online')
    loop
        execute format('drop policy %I on %I.%I',
            existing_policy.policyname,
            existing_policy.schemaname,
            existing_policy.tablename);
    end loop;
end;
$$;

create policy "outlet admins read own admin record"
    on public.outlet_admins for select to authenticated
    using (user_id = auth.uid());

create policy "outlet admins read online orders"
    on public.outlet_pedidos_online for select to authenticated
    using (exists (
        select 1 from public.outlet_admins a where a.user_id = auth.uid()
    ));

revoke all on public.outlet_integration_secrets, public.outlet_oauth_states from anon, authenticated;
revoke all on public.outlet_admins, public.outlet_pedidos_online from anon, authenticated;
grant select on public.outlet_pedidos_online to authenticated;
grant select on public.outlet_admins to authenticated;
grant all on public.outlet_admins, public.outlet_integration_secrets,
    public.outlet_oauth_states, public.outlet_pedidos_online to service_role;

create or replace function public.apply_online_payment(
    p_order_id uuid,
    p_payment_status text,
    p_payment_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_order public.outlet_pedidos_online%rowtype;
    v_item jsonb;
    v_quantity integer;
    v_product_id text;
    v_conflict boolean := false;
begin
    select * into v_order
    from public.outlet_pedidos_online
    where id = p_order_id
    for update;

    if not found then
        raise exception 'Online order not found';
    end if;

    if p_payment_status = 'approved' then
        if v_order.status in ('paid', 'paid_inventory_conflict') then
            return jsonb_build_object('status', v_order.status, 'already_processed', true);
        end if;

        for v_item in select value from jsonb_array_elements(v_order.itens)
        loop
            v_product_id := v_item->>'id';
            v_quantity := (v_item->>'quantity')::integer;
            if v_product_id is null or v_quantity < 1 then
                raise exception 'Invalid product data in online order';
            end if;

            update public.outlet_produtos
            set estoque = estoque - v_quantity
            where id::text = v_product_id and estoque >= v_quantity;

            if not found then
                v_conflict := true;
                exit;
            end if;
        end loop;

        if v_conflict then
            raise exception 'Insufficient inventory for approved online order';
        end if;

        update public.outlet_pedidos_online
        set status = 'paid',
            payment_status = p_payment_status,
            payment_id = p_payment_id,
            updated_at = now()
        where id = p_order_id;
        return jsonb_build_object('status', 'paid', 'already_processed', false);
    end if;

    if p_payment_status in ('rejected', 'cancelled', 'refunded', 'charged_back') then
        update public.outlet_pedidos_online
        set payment_status = p_payment_status,
            payment_id = p_payment_id,
            status = case p_payment_status
                when 'rejected' then 'payment_rejected'
                when 'cancelled' then 'payment_cancelled'
                else 'payment_refunded'
            end,
            updated_at = now()
        where id = p_order_id;
    else
        update public.outlet_pedidos_online
        set payment_status = p_payment_status,
            payment_id = p_payment_id,
            updated_at = now()
        where id = p_order_id and status not in ('paid', 'paid_inventory_conflict');
    end if;
    return jsonb_build_object('status', p_payment_status, 'already_processed', false);
exception
    when others then
        if sqlerrm = 'Insufficient inventory for approved online order' then
            update public.outlet_pedidos_online
            set status = 'paid_inventory_conflict',
                payment_status = p_payment_status,
                payment_id = p_payment_id,
                updated_at = now()
            where id = p_order_id;
            return jsonb_build_object('status', 'paid_inventory_conflict', 'already_processed', false);
        end if;
        raise;
end;
$$;

revoke all on function public.apply_online_payment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.apply_online_payment(uuid, text, text) to service_role;
