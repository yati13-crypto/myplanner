alter table public.tasks
  add column if not exists deadline_time time;

update public.tasks
set status = 'todo'
where status in ('inbox', 'postponed', 'cancelled');

alter table public.tasks
  drop constraint if exists tasks_status_check;

alter table public.tasks
  add constraint tasks_status_check
    check (status in ('todo', 'in_progress', 'completed'));
