create table if not exists public.daily_task_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 240),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists daily_task_templates_user_title_idx
  on public.daily_task_templates (user_id, title);

create table if not exists public.planned_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_date date not null,
  end_date date,
  start_time time not null,
  end_time time not null,
  activity_type text not null check (activity_type in ('task', 'daily', 'event')),
  task_id uuid,
  template_id uuid,
  title_snapshot text not null check (char_length(title_snapshot) between 1 and 240),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  completed boolean not null default false,
  completed_at timestamptz,
  color text not null default '#9299ff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  description text not null default '',
  recurrence_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planned_activity_time_check check (end_time > start_time),
  foreign key (user_id, task_id) references public.tasks (user_id, id) on delete set null,
  foreign key (template_id) references public.daily_task_templates (id) on delete set null
);

create index if not exists planned_activities_user_date_idx
  on public.planned_activities (user_id, plan_date, start_time);

alter table public.planned_activities
  add column if not exists recurrence_id uuid;

alter table public.planned_activities
  add column if not exists end_date date;

update public.planned_activities
set end_date = plan_date
where end_date is null;

alter table public.planned_activities
  alter column end_date set default null,
  alter column end_date set not null;

alter table public.planned_activities
  drop constraint if exists planned_activity_time_check;

alter table public.planned_activities
  add constraint planned_activity_date_time_check
  check (
    end_date >= plan_date
    and (
      end_date > plan_date
      or end_time > start_time
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'planned_activities_user_recurrence_fk'
  ) then
    alter table public.planned_activities
      add constraint planned_activities_user_recurrence_fk
      foreign key (user_id, recurrence_id)
      references public.task_recurrences (user_id, id)
      on delete set null;
  end if;
end
$$;

alter table public.planned_activities enable row level security;
alter table public.daily_task_templates enable row level security;

grant select, insert, update, delete on public.daily_task_templates to authenticated;
grant select, insert, update, delete on public.planned_activities to authenticated;

drop policy if exists "Users can manage their daily templates" on public.daily_task_templates;
create policy "Users can manage their daily templates"
  on public.daily_task_templates for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage their planned activities" on public.planned_activities;
create policy "Users can manage their planned activities"
  on public.planned_activities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

do $$
begin
  alter publication supabase_realtime add table public.daily_task_templates;
exception when duplicate_object then null;
end
$$;

do $$
begin
  alter publication supabase_realtime add table public.planned_activities;
exception when duplicate_object then null;
end
$$;
