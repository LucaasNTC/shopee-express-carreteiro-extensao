-- supabase/schema.sql
-- Execute este script no SQL Editor do Supabase para ativar o modo Nuvem Real-Time.
--
-- ATENÇÃO (SEGURANÇA):
-- As políticas abaixo permitem leitura e inserção abertas para facilitar testes de
-- demonstração / TCC. Antes de publicar em produção com dados reais, substitua as
-- políticas por regras baseadas em autenticação (auth.uid() e roles de operador/motorista).

create table if not exists public.orders (
  order_id text primary key,
  driver_name text not null,
  driver_phone text,
  truck_model text,
  plate text,
  cargo_info text,
  status text default 'Em trânsito',
  progress_percent integer default 0 check (progress_percent >= 0 and progress_percent <= 100),
  updated_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(order_id) on delete cascade,
  sender text not null check (sender in ('operator', 'driver')),
  content text not null,
  msg_type text default 'text',
  created_at timestamptz default now()
);

create index if not exists idx_messages_order_created
  on public.messages(order_id, created_at asc);

alter table public.orders enable row level security;
alter table public.messages enable row level security;

-- Políticas de demonstração / protótipo acadêmico
create policy "demo_read_orders" on public.orders for select using (true);
create policy "demo_insert_messages" on public.messages for insert with check (true);
create policy "demo_read_messages" on public.messages for select using (true);
