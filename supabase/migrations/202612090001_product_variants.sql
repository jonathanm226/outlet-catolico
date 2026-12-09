alter table public.outlet_produtos
    add column if not exists modelo text,
    add column if not exists tamanho text,
    add column if not exists cor text;

update public.outlet_produtos
set modelo = nome
where modelo is null or btrim(modelo) = '';
