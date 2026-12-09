alter table public.tasks
  alter column task_date drop not null;

alter table public.tasks
  add column if not exists status text,
  add column if not exists start_date date,
  add column if not exists deadline_date date,
  add column if not exists is_important boolean not null default false,
  add column if not exists is_urgent boolean not null default false,
  add column if not exists is_favorite boolean not null default false,
  add column if not exists completed_at timestamptz;

update public.tasks
set status = case when completed then 'completed' else 'todo' end
where status is null;

alter table public.tasks
  alter column status set default 'todo',
  alter column status set not null;

alter table public.tasks
  drop constraint if exists tasks_status_check,
  drop constraint if exists tasks_priority_check;

alter table public.tasks
  add constraint tasks_status_check
    check (status in ('inbox', 'todo', 'in_progress', 'postponed', 'completed', 'cancelled')),
  add constraint tasks_priority_check
    check (priority in ('low', 'normal', 'high', 'critical'));

create index if not exists tasks_user_status_idx
  on public.tasks (user_id, status);

create index if not exists tasks_user_deadline_idx
  on public.tasks (user_id, deadline_date)
  where deadline_date is not null;

create or replace function public.sync_task_completion_status()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    if new.completed then
      new.status := 'completed';
    else
      new.completed := new.status = 'completed';
    end if;

    if new.status = 'completed' and new.completed_at is null then
      new.completed_at := now();
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    new.completed := new.status = 'completed';
  elsif new.completed is distinct from old.completed then
    new.status := case when new.completed then 'completed' else 'todo' end;
  end if;

  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status <> 'completed' and old.status = 'completed' then
    new.completed_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists tasks_sync_completion_status on public.tasks;
create trigger tasks_sync_completion_status
before insert or update of status, completed on public.tasks
for each row execute function public.sync_task_completion_status();
