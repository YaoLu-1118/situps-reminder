create table if not exists public.checkins (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 checkin_date date not null default (now() at time zone 'UTC')::date,
 created_at timestamptz not null default now(),
 unique(user_id, checkin_date)
);
create table if not exists public.push_subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 subscription jsonb not null,
 timezone text not null default 'UTC',
 last_reminder_date date,
 created_at timestamptz not null default now()
);
alter table public.checkins enable row level security;
alter table public.push_subscriptions enable row level security;
create policy "Users can read own checkins" on public.checkins for select to authenticated using(auth.uid()=user_id);
create policy "Users can create own checkins" on public.checkins for insert to authenticated with check(auth.uid()=user_id);
create policy "Users can read own push subscription" on public.push_subscriptions for select to authenticated using(auth.uid()=user_id);
create policy "Users can add or update own push subscription" on public.push_subscriptions for insert to authenticated with check(auth.uid()=user_id);
create policy "Users can update own push subscription" on public.push_subscriptions for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
-- Service-role key used only by the server-side cron endpoint bypasses RLS.

-- A small public aggregate for the dashboard. It reveals only today's total, not user identities.
create or replace function public.today_checkin_count()
returns bigint
language sql
security definer
set search_path = public
as $$
  select count(*) from public.checkins
  where checkin_date = (now() at time zone 'UTC')::date;
$$;
grant execute on function public.today_checkin_count() to authenticated;

-- Public-facing nickname profile; emails are deliberately not exposed in the completion list.
create table if not exists public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '挑战者',
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Users can insert own profile" on public.profiles for insert to authenticated with check(auth.uid()=user_id);
create policy "Users can update own profile" on public.profiles for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "Users can read own profile" on public.profiles for select to authenticated using(auth.uid()=user_id);

create or replace function public.today_checkin_list()
returns table(display_name text, created_at timestamptz)
language sql
security definer
set search_path = public
as $$
 select coalesce(p.display_name, '挑战者'), c.created_at
 from public.checkins c
 left join public.profiles p on p.user_id=c.user_id
 where c.checkin_date = (now() at time zone 'UTC')::date
 order by c.created_at asc;
$$;
grant execute on function public.today_checkin_list(date) to authenticated;

-- Automatically create the profile from the optional display_name supplied at signup.
create or replace function public.handle_new_user_profile()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(user_id,display_name)
 values(new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'display_name'),24),''),'挑战者'))
 on conflict(user_id) do nothing;
 return new;
end;
$$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure public.handle_new_user_profile();
