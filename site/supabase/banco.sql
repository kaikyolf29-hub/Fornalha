-- Banco da loja da Fornalha 3D (projeto Supabase "fornalha-loja", sa-east-1). Já aplicado pelo conector em 28/11/2026
-- (migrações "compras_da_fornalha" e "loja_config_versoes_instaladores"); fica aqui para refazer do zero.
-- Todas as tabelas com RLS ligado e SEM policy: só a função "loja" (chave de serviço) lê e grava.

create table if not exists public.compras (
  id bigint generated always as identity primary key,
  stripe_sessao text not null unique,
  email text not null,
  chave text not null,
  moeda text,
  valor integer,
  modo_real boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists compras_email on public.compras (lower(email));
-- reembolso (02/12/2026, migração "compras_reembolso"): o aviso charge.refunded da Stripe acha a compra pelo
-- payment_intent e marca reembolsada_em; a chave dela entra na lista de canceladas das versões novas
alter table public.compras add column if not exists payment_intent text;
alter table public.compras add column if not exists reembolsada_em timestamptz;
create index if not exists compras_payment_intent on public.compras (payment_intent);
alter table public.compras enable row level security;

-- segredo do webhook da Stripe e o par de chaves de assinatura (a privada nunca sai daqui)
create table if not exists public.config (
  chave text primary key,
  valor text not null,
  criado_em timestamptz not null default now()
);
alter table public.config enable row level security;

create table if not exists public.arquivos (
  commit text not null,
  sistema text not null,
  caminho text not null,
  sha256 text not null,
  tamanho bigint,
  criado_em timestamptz not null default now(),
  primary key (commit, sistema)
);
alter table public.arquivos enable row level security;

create table if not exists public.versoes (
  commit text primary key,
  versao text not null,
  data date not null default current_date,
  arquivos jsonb not null,
  sha256 jsonb not null default '{}'::jsonb,
  atual boolean not null default false,
  criado_em timestamptz not null default now()
);
create unique index if not exists versoes_uma_atual on public.versoes (atual) where atual;
alter table public.versoes enable row level security;

-- instaladores: balde privado (50 MB por arquivo, o limite do plano grátis)
insert into storage.buckets (id, name, public, file_size_limit)
values ('instaladores', 'instaladores', false, 52428800)
on conflict (id) do nothing;
