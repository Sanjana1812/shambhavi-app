-- Shambhavi: users who can log in, one-time codes, login sessions.
create table public.users (
  id text primary key,
  role text not null check (role in ('admin','agent','godown','delivery','customer')),
  phone text unique check (phone ~ '^[6-9][0-9]{9}$'),
  login_id text unique,
  name text not null,
  godown_id text,
  status text not null default 'active' check (status in ('active','pending','rejected','hold','off')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.otp_codes (
  id bigint generated always as identity primary key,
  user_id text not null references public.users(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts int not null default 0,
  used_at timestamptz,
  replaced_at timestamptz
);
create index otp_codes_user_created on public.otp_codes (user_id, created_at desc);
create table public.sessions (
  token_hash text primary key,
  user_id text not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index sessions_user on public.sessions (user_id);
alter table public.users enable row level security;
alter table public.otp_codes enable row level security;
alter table public.sessions enable row level security;
revoke all on public.users, public.otp_codes, public.sessions from anon, authenticated;

-- Test logins (same as the app's ready-made test data)
insert into public.users (id, role, phone, login_id, name, godown_id, status) values
 ('ad','admin','9845000000',null,'Admin',null,'active'),
 ('s1','godown','9845011111',null,'Manjunath','g1','active'),
 ('a1','delivery','9845022222',null,'Ravi','g1','active'),
 ('a2','delivery','9845033333',null,'Kiran','g1','active'),
 ('s2','godown','9845044444',null,'Prakash','g2','active'),
 ('a3','delivery','9845055555',null,'Mahesh','g2','active'),
 ('a4','delivery','9845066666',null,'Naveen','g2','active'),
 ('AG1','agent','9886110001','AG1','Suresh Naik',null,'active'),
 ('c1','customer','9848012345',null,'Ramesh','g1','active');

-- The backend logs in as its own limited role (password set separately, never in git):
-- create role shambhavi_api login password '...' noinherit bypassrls;
-- grant usage on schema public to shambhavi_api;
-- grant select, insert, update on public.users, public.otp_codes, public.sessions to shambhavi_api;
