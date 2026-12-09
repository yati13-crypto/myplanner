create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default '#8b93ff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create unique index if not exists categories_user_name_ci_idx
  on public.categories (user_id, lower(name));

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create unique index if not exists tags_user_name_ci_idx
  on public.tags (user_id, lower(name));

create unique index if not exists tasks_user_id_id_idx
  on public.tasks (user_id, id);

create table if not exists public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null,
  title text not null check (char_length(title) between 1 and 160),
  completed boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, task_id) references public.tasks (user_id, id) on delete cascade
);

create table if not exists public.task_tags (
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null,
  tag_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (task_id, tag_id),
  foreign key (user_id, task_id) references public.tasks (user_id, id) on delete cascade,
  foreign key (user_id, tag_id) references public.tags (user_id, id) on delete cascade
);

create table if not exists public.task_recurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly', 'custom')),
  interval_count integer not null default 1 check (interval_count between 1 and 365),
  weekdays smallint[] not null default '{}',
  month_day smallint check (month_day is null or month_day between 1 and 31),
  year_month smallint check (year_month is null or year_month between 1 and 12),
  ends_on date,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table if not exists public.daily_plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null,
  plan_date date not null,
  group_name text not null default 'other' check (group_name in ('main', 'other', 'done')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, task_id, plan_date),
  foreign key (user_id, task_id) references public.tasks (user_id, id) on delete cascade
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  task_title text not null,
  started_at timestamptz not null,
  last_resumed_at timestamptz,
  last_heartbeat_at timestamptz,
  ended_at timestamptz,
  active_seconds integer not null default 0 check (active_seconds >= 0),
  status text not null default 'running' check (status in ('running', 'paused', 'completed', 'interrupted')),
  session_type text not null default 'focus' check (session_type in ('focus', 'short_break', 'long_break')),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  type text not null check (type in ('deadline_soon', 'overdue', 'task_time', 'task_completed', 'daily_plan')),
  title text not null,
  scheduled_at timestamptz not null,
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.tasks
  add column if not exists description text not null default '',
  add column if not exists estimated_minutes integer check (estimated_minutes is null or estimated_minutes between 1 and 100000),
  add column if not exists category_id uuid,
  add column if not exists recurrence_id uuid,
  add column if not exists occurrence_date date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tasks_user_category_fk') then
    alter table public.tasks
      add constraint tasks_user_category_fk
      foreign key (user_id, category_id)
      references public.categories (user_id, id)
      on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_user_recurrence_fk') then
    alter table public.tasks
      add constraint tasks_user_recurrence_fk
      foreign key (user_id, recurrence_id)
      references public.task_recurrences (user_id, id)
      on delete restrict;
  end if;
end
$$;

create unique index if not exists tasks_recurrence_occurrence_idx
  on public.tasks (recurrence_id, occurrence_date)
  where recurrence_id is not null and occurrence_date is not null;

create index if not exists task_subtasks_task_position_idx
  on public.task_subtasks (user_id, task_id, position);

create index if not exists task_tags_user_task_idx
  on public.task_tags (user_id, task_id);

create index if not exists daily_plan_items_user_date_position_idx
  on public.daily_plan_items (user_id, plan_date, position);

create index if not exists focus_sessions_user_started_idx
  on public.focus_sessions (user_id, started_at desc);

create index if not exists notifications_user_schedule_idx
  on public.notifications (user_id, scheduled_at)
  where delivered_at is null;

insert into public.categories (user_id, name, color, position)
select users.id, defaults.name, defaults.color, defaults.position
from auth.users as users
cross join (values
  ('Работа', '#8b93ff', 0),
  ('Учёба', '#6db8f5', 1),
  ('Личные дела', '#83d6b2', 2),
  ('Проекты', '#e9b56a', 3),
  ('Финансы', '#ef8c9a', 4),
  ('Другое', '#9097a4', 5)
) as defaults(name, color, position)
on conflict do nothing;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'categories',
    'tags',
    'task_subtasks',
    'task_tags',
    'task_recurrences',
    'daily_plan_items',
    'focus_sessions',
    'notifications',
    'user_preferences'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
      execute format('drop policy if exists "Users can manage their own rows" on public.%I', table_name);
    execute format('create policy "Users can manage their own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', table_name);
    begin
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    exception
      when duplicate_object then null;
    end;
  end loop;
end
$$;
