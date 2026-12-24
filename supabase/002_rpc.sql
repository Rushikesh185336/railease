-- RailEase — 002_rpc.sql
-- Atomic booking lifecycle RPCs (run after 001_schema.sql).
-- Unofficial concept. Not affiliated with IRCTC. No real tickets.

-- Helper: generate a demo PNR like RE8K4M2P9Q
create or replace function generate_demo_pnr()
returns text
language plpgsql
as $$
declare
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_pnr text;
  v_i int;
begin
  loop
    v_pnr := 'RE';
    for v_i in 1..8 loop
      v_pnr := v_pnr || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from bookings where pnr = v_pnr);
  end loop;
  return v_pnr;
end;
$$;

-- Helper: lazily ensure a train_run row exists for (train_id, service_date)
create or replace function ensure_train_run(p_train_id uuid, p_service_date date)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run_id uuid;
begin
  insert into train_runs (train_id, service_date)
  values (p_train_id, p_service_date)
  on conflict (train_id, service_date) do nothing;

  select id into v_run_id
  from train_runs
  where train_id = p_train_id and service_date = p_service_date;

  return v_run_id;
end;
$$;

-- Helper: release all expired holds atomically inside RPCs
create or replace function release_expired_holds()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  with expired as (
    update bookings
    set status = 'expired', updated_at = now()
    where status = 'held' and hold_expires_at <= now()
    returning id
  )
  update seat_allocations
  set status = 'released'
  where booking_id in (select id from expired)
    and status = 'held';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Helper: server-side fare calculation
create or replace function compute_fare_per_seat(
  p_class_code text,
  p_distance_km numeric,
  p_quota text default 'GN'
)
returns numeric
language plpgsql
stable
as $$
declare
  v_rule fare_rules%rowtype;
  v_raw numeric;
begin
  select * into v_rule from fare_rules where class_code = p_class_code;
  if not found then
    raise exception 'INVALID_CLASS';
  end if;

  v_raw := greatest(v_rule.min_fare, v_rule.base_fare + (p_distance_km * v_rule.rate_per_km));
  if p_quota = 'SS' then
    -- Demo Senior Citizen discount (20% off base/distance component)
    v_raw := v_raw * 0.8;
  end if;

  return round(v_raw + v_rule.reservation_fee, 0);
end;
$$;

-- 1. Atomic 10-minute seat hold
create or replace function create_seat_hold(
  p_train_id uuid,
  p_service_date date,
  p_from_code text,
  p_to_code text,
  p_class_code text,
  p_quota text,
  p_seat_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_run_id uuid;
  v_from stops%rowtype;
  v_to stops%rowtype;
  v_range int4range;
  v_distance numeric;
  v_fare_each numeric;
  v_total_fare numeric;
  v_booking_id uuid;
  v_expires_at timestamptz := now() + interval '10 minutes';
  v_seat_id uuid;
  v_seat_count int := coalesce(array_length(p_seat_ids, 1), 0);
begin
  if v_user_id is null then
    return jsonb_build_object('error', 'AUTH_REQUIRED');
  end if;

  if v_seat_count < 1 or v_seat_count > 6 then
    return jsonb_build_object('error', 'INVALID_SEAT_COUNT');
  end if;

  -- Release expired holds first inside the same transaction
  perform release_expired_holds();

  select * into v_from from stops where train_id = p_train_id and station_code = p_from_code;
  select * into v_to from stops where train_id = p_train_id and station_code = p_to_code;

  if v_from.id is null or v_to.id is null or v_from.stop_order >= v_to.stop_order then
    return jsonb_build_object('error', 'INVALID_ROUTE');
  end if;

  v_range := int4range(v_from.stop_order, v_to.stop_order, '[)');
  v_distance := v_to.distance_km - v_from.distance_km;
  v_fare_each := compute_fare_per_seat(p_class_code, v_distance, coalesce(p_quota, 'GN'));
  v_total_fare := v_fare_each * v_seat_count;
  v_run_id := ensure_train_run(p_train_id, p_service_date);

  insert into bookings (
    user_id, run_id, from_station_code, to_station_code,
    from_stop_order, to_stop_order, class_code, quota,
    status, seat_count, base_fare, total_fare, hold_expires_at
  )
  values (
    v_user_id, v_run_id, p_from_code, p_to_code,
    v_from.stop_order, v_to.stop_order, p_class_code, coalesce(p_quota, 'GN'),
    'held', v_seat_count, v_fare_each, v_total_fare, v_expires_at
  )
  returning id into v_booking_id;

  -- Insert allocations; exclusion constraint enforces no overlap atomically
  foreach v_seat_id in array p_seat_ids loop
    if not exists (
      select 1
      from seats s
      join coaches c on c.id = s.coach_id
      where s.id = v_seat_id
        and c.train_id = p_train_id
        and c.class_code = p_class_code
    ) then
      raise exception 'INVALID_SEAT';
    end if;

    insert into seat_allocations (booking_id, run_id, seat_id, stop_range, status)
    values (v_booking_id, v_run_id, v_seat_id, v_range, 'held');
  end loop;

  return jsonb_build_object(
    'booking_id', v_booking_id,
    'status', 'held',
    'hold_expires_at', v_expires_at,
    'base_fare', v_fare_each,
    'total_fare', v_total_fare
  );
exception
  when exclusion_violation then
    return jsonb_build_object('error', 'SEAT_UNAVAILABLE');
  when others then
    return jsonb_build_object('error', sqlerrm);
end;
$$;

-- 2. Idempotent demo payment confirmation
create or replace function confirm_booking(
  p_booking_id uuid,
  p_passengers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking bookings%rowtype;
  v_pnr text;
  v_p jsonb;
begin
  if v_user_id is null then
    return jsonb_build_object('error', 'AUTH_REQUIRED');
  end if;

  select * into v_booking
  from bookings
  where id = p_booking_id and user_id = v_user_id
  for update;

  if not found then
    return jsonb_build_object('error', 'NOT_FOUND');
  end if;

  -- Idempotency: return existing confirmation on double-click / retry
  if v_booking.status = 'confirmed' then
    return jsonb_build_object('booking_id', v_booking.id, 'pnr', v_booking.pnr, 'status', 'confirmed');
  end if;

  if v_booking.status <> 'held' or v_booking.hold_expires_at <= now() then
    update bookings set status = 'expired', updated_at = now() where id = v_booking.id and status = 'held';
    update seat_allocations set status = 'released' where booking_id = v_booking.id and status = 'held';
    return jsonb_build_object('error', 'HOLD_EXPIRED');
  end if;

  if jsonb_array_length(p_passengers) <> v_booking.seat_count then
    return jsonb_build_object('error', 'PASSENGER_COUNT_MISMATCH');
  end if;

  delete from passengers where booking_id = v_booking.id;
  for v_p in select * from jsonb_array_elements(p_passengers) loop
    insert into passengers (booking_id, seat_id, full_name, age, gender, berth_pref)
    values (
      v_booking.id,
      (v_p->>'seat_id')::uuid,
      trim(v_p->>'full_name'),
      (v_p->>'age')::int,
      v_p->>'gender',
      coalesce(v_p->>'berth_pref', 'NP')
    );
  end loop;

  v_pnr := generate_demo_pnr();

  update bookings
  set status = 'confirmed',
      pnr = v_pnr,
      confirmed_at = now(),
      hold_expires_at = null,
      updated_at = now()
  where id = v_booking.id;

  update seat_allocations
  set status = 'confirmed'
  where booking_id = v_booking.id;

  return jsonb_build_object('booking_id', v_booking.id, 'pnr', v_pnr, 'status', 'confirmed');
end;
$$;

-- 3. Release seats on demo payment failure or manual release
create or replace function release_held_booking(
  p_booking_id uuid,
  p_reason text default 'failed'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_next_status text := case when p_reason = 'expired' then 'expired' else 'failed' end;
begin
  if v_user_id is null then
    return jsonb_build_object('error', 'AUTH_REQUIRED');
  end if;

  update bookings
  set status = v_next_status, hold_expires_at = null, updated_at = now()
  where id = p_booking_id and user_id = v_user_id and status = 'held';

  if not found then
    return jsonb_build_object('error', 'NOT_HELD');
  end if;

  update seat_allocations
  set status = 'released'
  where booking_id = p_booking_id and status = 'held';

  return jsonb_build_object('booking_id', p_booking_id, 'status', v_next_status);
end;
$$;

-- 4. All-or-nothing cancellation
create or replace function cancel_booking(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking bookings%rowtype;
begin
  if v_user_id is null then
    return jsonb_build_object('error', 'AUTH_REQUIRED');
  end if;

  select * into v_booking
  from bookings
  where id = p_booking_id and user_id = v_user_id
  for update;

  if not found then
    return jsonb_build_object('error', 'NOT_FOUND');
  end if;

  if v_booking.status = 'cancelled' then
    return jsonb_build_object('booking_id', v_booking.id, 'status', 'cancelled');
  end if;

  if v_booking.status not in ('held', 'confirmed') then
    return jsonb_build_object('error', 'CANNOT_CANCEL');
  end if;

  update bookings
  set status = 'cancelled', cancelled_at = now(), hold_expires_at = null, updated_at = now()
  where id = v_booking.id;

  update seat_allocations
  set status = 'released'
  where booking_id = v_booking.id and status in ('held', 'confirmed');

  return jsonb_build_object('booking_id', v_booking.id, 'status', 'cancelled');
end;
$$;

-- 5. Public non-PII PNR lookup (preserves strict RLS on bookings & passengers)
create or replace function get_pnr_status(p_pnr text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res jsonb;
begin
  select jsonb_build_object(
    'pnr', b.pnr,
    'status', b.status,
    'train_number', t.train_number,
    'train_name', t.name,
    'service_date', r.service_date,
    'from_station_code', b.from_station_code,
    'to_station_code', b.to_station_code,
    'class_code', b.class_code,
    'quota', b.quota,
    'seat_count', b.seat_count,
    'total_fare', b.total_fare,
    'seats', coalesce((
      select jsonb_agg(c.coach_code || '-' || s.seat_number || ' (' || s.berth_type || ')' order by c.coach_order, s.seat_number)
      from seat_allocations sa
      join seats s on s.id = sa.seat_id
      join coaches c on c.id = s.coach_id
      where sa.booking_id = b.id
    ), '[]'::jsonb)
  ) into v_res
  from bookings b
  join train_runs r on r.id = b.run_id
  join trains t on t.id = r.train_id
  where upper(b.pnr) = upper(trim(p_pnr));

  if v_res is null then
    return jsonb_build_object('error', 'PNR_NOT_FOUND');
  end if;

  return v_res;
end;
$$;

