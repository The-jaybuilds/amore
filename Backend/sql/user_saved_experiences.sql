create table if not exists public.user_saved_experiences (
  user_id uuid not null references public.users(id) on delete cascade,
  experience_id text not null
    check (length(btrim(experience_id)) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, experience_id)
);

alter table public.user_saved_experiences enable row level security;
