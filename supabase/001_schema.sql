-- RailEase — 001_schema.sql
-- Unofficial concept. Not affiliated with IRCTC. No real tickets.
-- Run this in Supabase SQL Editor first.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;
create extension if not exists pg_trgm;

-- 1. Stations
create table if not exists stations (
  code text primary key,
  name text not null,
  city text not null,
  state text not null,
  aliases text[] not null default '{}',
  search_text text generated always as (
    lower(code || ' ' || name || ' ' || city || ' ' || array_to_string(aliases, ' '))
  ) stored
);

create index if not exists idx_stations_search_trgm
  on stations using gin (search_text gin_trgm_ops);

-- 2. Fare rules (single source of truth for server-side fare calculation)
create table if not exists fare_rules (
  class_code text primary key check (class_code in ('2S', 'CC', 'SL', '3A', '2A', '1A')),
  class_name text not null,
  base_fare numeric(10, 2) not null check (base_fare >= 0),
  rate_per_km numeric(10, 2) not null check (rate_per_km > 0),
  min_fare numeric(10, 2) not null check (min_fare >= 0),
  reservation_fee numeric(10, 2) not null default 0
);

-- 3. Trains
create table if not exists trains (
  id uuid primary key default gen_random_uuid(),
  train_number text unique not null,
  name text not null,
  train_type text not null default 'Express',
  runs_on_days int[] not null default '{0,1,2,3,4,5,6}', -- 0=Sun..6=Sat
  is_sample boolean not null default true
);

-- 4. Stops (includes day_offset so overnight trains compute durations accurately)
create table if not exists stops (
  id uuid primary key default gen_random_uuid(),
  train_id uuid not null references trains(id) on delete cascade,
  station_code text not null references stations(code),
  stop_order int not null check (stop_order >= 0),
  arrival_time time,
  departure_time time,
  day_offset int not null default 0 check (day_offset >= 0),
  distance_km numeric(8, 2) not null check (distance_km >= 0),
  platform text,
  unique (train_id, stop_order),
  unique (train_id, station_code)
);

create index if not exists idx_stops_station_code on stops(station_code);

-- 5. Coaches & Seats
create table if not exists coaches (
  id uuid primary key default gen_random_uuid(),
  train_id uuid not null references trains(id) on delete cascade,
  coach_code text not null,
  class_code text not null references fare_rules(class_code),
  coach_order int not null default 0,
  unique (train_id, coach_code)
);

create table if not exists seats (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references coaches(id) on delete cascade,
  seat_number int not null check (seat_number > 0),
  berth_type text not null check (berth_type in ('LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'MS', 'AS')),
  unique (coach_id, seat_number)
);

-- 6. Train runs (a train operating on a specific IST service date)
create table if not exists train_runs (
  id uuid primary key default gen_random_uuid(),
  train_id uuid not null references trains(id) on delete cascade,
  service_date date not null,
  unique (train_id, service_date)
);

-- 7. Saved passengers (for one-tap add)
create table if not exists saved_passengers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  age int not null check (age >= 1 and age <= 120),
  gender text not null check (gender in ('F', 'M', 'O')),
  berth_pref text not null default 'NP' check (berth_pref in ('NP', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS')),
  created_at timestamptz not null default now()
);

create index if not exists idx_saved_passengers_user on saved_passengers(user_id);

-- 8. Bookings
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null references train_runs(id),
  from_station_code text not null references stations(code),
  to_station_code text not null references stations(code),
  from_stop_order int not null,
  to_stop_order int not null,
  class_code text not null references fare_rules(class_code),
  quota text not null default 'GN' check (quota in ('GN', 'SS')),
  pnr text unique,
  status text not null check (status in ('held', 'confirmed', 'cancelled', 'expired', 'failed')),
  seat_count int not null check (seat_count between 1 and 6),
  base_fare numeric(10, 2) not null check (base_fare >= 0),
  total_fare numeric(10, 2) not null check (total_fare >= 0),
  hold_expires_at timestamptz,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_booking_stops check (from_stop_order < to_stop_order)
);

create index if not exists idx_bookings_user on bookings(user_id, created_at desc);
create index if not exists idx_bookings_pnr on bookings(pnr) where pnr is not null;
create index if not exists idx_bookings_held_expiry on bookings(hold_expires_at) where status = 'held';

-- 9. Passengers attached to a booking (no Aadhaar, no real IDs)
create table if not exists passengers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  seat_id uuid not null references seats(id),
  full_name text not null check (char_length(trim(full_name)) >= 2),
  age int not null check (age >= 1 and age <= 120),
  gender text not null check (gender in ('F', 'M', 'O')),
  berth_pref text not null default 'NP' check (berth_pref in ('NP', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS'))
);

create index if not exists idx_passengers_booking on passengers(booking_id);

-- 10. Seat allocations — DB-enforced concurrency guard
-- Uses half-open int4range [from_stop_order, to_stop_order) so a passenger
-- boarding at stop 4 can occupy a seat vacated at stop 4.
create table if not exists seat_allocations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  run_id uuid not null references train_runs(id),
  seat_id uuid not null references seats(id),
  stop_range int4range not null,
  status text not null check (status in ('held', 'confirmed', 'released')),
  created_at timestamptz not null default now(),
  constraint valid_stop_range check (
    not isempty(stop_range)
    and lower_inc(stop_range)
    and not upper_inc(stop_range)
  ),
  constraint no_double_booking exclude using gist (
    run_id with =,
    seat_id with =,
    stop_range with &&
  ) where (status in ('held', 'confirmed'))
);

create index if not exists idx_allocations_run_seat on seat_allocations(run_id, seat_id);
create index if not exists idx_allocations_booking on seat_allocations(booking_id);

