-- Phones that can receive notifications (Firebase Cloud Messaging device tokens).
create table public.push_tokens (
  token text primary key,
  user_id text not null references public.users(id) on delete cascade,
  platform text not null default 'android',
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index push_tokens_user on public.push_tokens (user_id) where active;
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
-- grant select, insert, update on public.push_tokens to shambhavi_api;
