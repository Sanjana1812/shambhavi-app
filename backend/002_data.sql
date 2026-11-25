-- Shambhavi: all app data (orders, stock, money, people, notifications) as records.
-- Every change gets a new `rev` number, so phones can ask "what changed since rev N?".
create sequence public.records_rev;
create table public.records (
  kind text not null check (kind in ('order','payment','ledger','customer','agent','staff','cash','note','creditRequest','godown','stock','minlevel')),
  id text not null,
  data jsonb not null,
  rev bigint not null default nextval('public.records_rev'),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (kind, id)
);
create index records_rev_idx on public.records (rev);
create index records_kind_idx on public.records (kind);
create table public.counters (name text primary key, value bigint not null);
insert into public.counters (name, value) values ('order', 1000), ('invoice', 0), ('customer', 101), ('godown', 2);
alter table public.records enable row level security;
alter table public.counters enable row level security;
revoke all on public.records, public.counters from anon, authenticated;
-- grant to the backend role (run where that role exists):
-- grant select, insert, update on public.records, public.counters to shambhavi_api;
-- grant usage on sequence public.records_rev to shambhavi_api;
