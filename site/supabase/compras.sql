-- Tabela das compras da Fornalha 3D. Rodar uma vez no Supabase: SQL Editor → New query → colar → Run.
-- Só o servidor (Pages Functions, com a chave de serviço) lê e grava; o site nunca lê direto.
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
alter table public.compras enable row level security;
-- sem nenhuma "policy": ninguém lê pela chave pública (anon); a chave de serviço passa por cima do RLS.
