-- "plan today?": one plan per user per day, and the todos placed on its line.
-- Run once in the Supabase SQL editor.

create table if not exists public.day_plans (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    day date not null, -- the user's local date
    start_min smallint not null default 360 check (start_min between 0 and 1440),
    end_min smallint not null default 1440 check (end_min between 0 and 1440),
    confirmed boolean not null default false,
    finished boolean not null default false,
    updated_at timestamptz not null default now(),
    primary key (user_id, day),
    check (end_min > start_min)
);

create table if not exists public.plan_slots (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    day date not null,
    todo_id uuid not null references public.todos (id) on delete cascade,
    minutes smallint not null check (minutes between 0 and 1439), -- minutes after midnight
    done boolean not null default false, -- ticked off after the plan was confirmed
    primary key (user_id, day, todo_id),
    foreign key (user_id, day) references public.day_plans (user_id, day) on delete cascade
);

-- Each user sees and changes only their own plans.
alter table public.day_plans enable row level security;
alter table public.plan_slots enable row level security;

drop policy if exists "own day plans" on public.day_plans;
create policy "own day plans" on public.day_plans
    for all to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "own plan slots" on public.plan_slots;
create policy "own plan slots" on public.plan_slots
    for all to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);
