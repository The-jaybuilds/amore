create table if not exists public.user_itineraries (
  user_id uuid primary key references public.users(id) on delete cascade,
  itinerary jsonb not null
    check (jsonb_typeof(itinerary) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.user_itineraries enable row level security;
