-- RailEase — 003_rls.sql
-- Row Level Security policies (run after 002_rpc.sql).
-- Unofficial concept. Not affiliated with IRCTC. No real tickets.

-- Public read-only catalog tables
alter table stations enable row level security;
alter table fare_rules enable row level security;
alter table trains enable row level security;
alter table stops enable row level security;
alter table coaches enable row level security;
alter table seats enable row level security;
alter table train_runs enable row level security;

create policy "stations_public_read" on stations for select using (true);
create policy "fare_rules_public_read" on fare_rules for select using (true);
create policy "trains_public_read" on trains for select using (true);
create policy "stops_public_read" on stops for select using (true);
create policy "coaches_public_read" on coaches for select using (true);
create policy "seats_public_read" on seats for select using (true);
create policy "train_runs_public_read" on train_runs for select using (true);

-- Saved passengers: strictly owner-only
alter table saved_passengers enable row level security;

create policy "saved_passengers_select_own" on saved_passengers
  for select using (auth.uid() = user_id);
create policy "saved_passengers_insert_own" on saved_passengers
  for insert with check (auth.uid() = user_id);
create policy "saved_passengers_update_own" on saved_passengers
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "saved_passengers_delete_own" on saved_passengers
  for delete using (auth.uid() = user_id);

-- Bookings: owner can read; all state transitions go through RPCs
alter table bookings enable row level security;

create policy "bookings_select_own" on bookings
  for select using (auth.uid() = user_id);

-- Passengers: owner can read via parent booking
alter table passengers enable row level security;

create policy "passengers_select_own" on passengers
  for select using (
    exists (
      select 1 from bookings b
      where b.id = passengers.booking_id and b.user_id = auth.uid()
    )
  );

-- Seat allocations: expose read-only availability (no booking_id/user PII via column grant or view in prod)
alter table seat_allocations enable row level security;

create policy "seat_allocations_read_own" on seat_allocations
  for select using (
    exists (
      select 1 from bookings b
      where b.id = seat_allocations.booking_id and b.user_id = auth.uid()
    )
  );

-- Anonymous/authenticated users may invoke RPCs safely
revoke all on function release_expired_holds() from public;
grant execute on function create_seat_hold(uuid, date, text, text, text, text, uuid[]) to authenticated;
grant execute on function confirm_booking(uuid, jsonb) to authenticated;
grant execute on function release_held_booking(uuid, text) to authenticated;
grant execute on function cancel_booking(uuid) to authenticated;
grant execute on function get_pnr_status(text) to anon, authenticated;

