create table if not exists public.credentials (
  credential_id text primary key,
  tar_id text not null unique,
  status text not null check (status in ('active', 'revoked')),
  record jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.credentials enable row level security;

revoke all on table public.credentials from anon, authenticated;
grant select, insert, update, delete on table public.credentials to service_role;

comment on table public.credentials is
  'Server-only VeriDegree metadata. Credential payloads remain governed by the Compellio Registry.';
