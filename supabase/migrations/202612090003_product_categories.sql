alter table public.outlet_produtos
    add column if not exists categorias text[] not null default '{}'::text[];
