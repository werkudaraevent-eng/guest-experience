-- LOCAL REVIEW ONLY: the owner applies this in the Supabase SQL Editor.
--
-- Asisten AI (9 Des 2026, docs/rancangan-asisten-ai.md): the super admin's API keys for the AI providers
-- (OpenAI, Claude, Gemini, and one OpenAI-compatible "Lainnya"), with each provider's model and effort.
-- One row per provider. The topmost usable row (enabled, with a key and a model) answers; the rest are
-- fallbacks in priority order. api_key holds the key sealed by the server (AES-256-GCM,
-- "v1.<iv>.<tag>.<data>"); it is never sent to a browser, only key_hint (its last 4 characters).
-- Only the server (service_role) reads or writes this table.
--
-- ROLLBACK (by hand): drop table public.ai_providers;
begin;

create table if not exists public.ai_providers (
  provider text primary key check (provider in ('openai', 'anthropic', 'google', 'compatible')),
  api_key text,
  key_hint text check (key_hint is null or char_length(key_hint) <= 8),
  model text not null default '' check (char_length(model) <= 120),
  effort text not null default 'low' check (effort in ('none', 'low', 'medium', 'high')),
  base_url text not null default '' check (char_length(base_url) <= 300),
  label text not null default '' check (char_length(label) <= 40),
  enabled boolean not null default true,
  priority smallint not null default 0,
  tested_at timestamptz,
  test_ok boolean,
  test_note text check (test_note is null or char_length(test_note) <= 200),
  updated_at timestamptz not null default now()
);

alter table public.ai_providers enable row level security;
revoke all on public.ai_providers from public, anon, authenticated;
grant select, insert, update, delete on public.ai_providers to service_role;

commit;
