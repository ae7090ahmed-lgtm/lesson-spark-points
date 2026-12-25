create table public.sign_in_attempts (
  key text primary key,
  attempts int not null,
  window_start timestamptz not null default now()
);
alter table public.sign_in_attempts enable row level security;
revoke all on public.sign_in_attempts from anon, authenticated;
grant all on public.sign_in_attempts to service_role;

create function public.take_sign_in_attempt(_key text, _limit int, _window interval)
returns boolean
language sql
set search_path = ''
as $$
  insert into public.sign_in_attempts as a (key, attempts) values (_key, 1)
  on conflict (key) do update set
    attempts = case when a.window_start < now() - _window then 1 else a.attempts + 1 end,
    window_start = case when a.window_start < now() - _window then now() else a.window_start end
  returning a.attempts <= _limit;
$$;
revoke execute on function public.take_sign_in_attempt from public, anon, authenticated;
grant execute on function public.take_sign_in_attempt to service_role;

create function public.return_sign_in_attempt(_key text)
returns void
language sql
set search_path = ''
as $$
  update public.sign_in_attempts set attempts = greatest(attempts - 1, 0) where key = _key;
$$;
revoke execute on function public.return_sign_in_attempt from public, anon, authenticated;
grant execute on function public.return_sign_in_attempt to service_role;

alter table public.student_credentials
  add column session_version int not null default 1,
  add column must_change boolean not null default false;

revoke all on public.student_credentials from anon, authenticated;
grant all on public.student_credentials to service_role;
revoke all on public.students, public.classes, public.student_awards from anon;