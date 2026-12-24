# RailEase

> **Unofficial concept. Not affiliated with IRCTC. No real tickets.**

A mobile-first redesign of Indian train booking built at ₹0 to demonstrate a clear 5-step booking flow:
**Search → Pick a seat → Hold for 10 minutes → Passenger details → Demo payment & printable PNR ticket.**

## Safety & Portfolio Ground Rules

- Original brand name and geometric SVG logo (**RailEase**). No IRCTC or Indian Railways logos.
- Disclaimer banner & footer appear on **every page** and on **printed/PDF tickets**.
- Never asks for IRCTC logins, Aadhaar numbers, or real card details.
- Sample schedules inspired by public CC0 `datameet/railways` routes — clearly labeled as sample data.

## Quick Start (Local Demo Mode)

No database or API keys required. Runs immediately in local demo mode mirroring the Supabase schema:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Demo Reviewer Account

Click **"Try demo reviewer account"** on the Sign In screen, or use:
- **Email:** `demo@railease.app`
- **Password:** `railease123`

Pre-seeded with fake saved passengers and a confirmed sample PNR (`RE48K2M7Q9`) so reviewers can test **My Bookings**, **Cancel & Re-book**, and **PNR Status** immediately.

## Architecture: Local Demo ↔ Supabase

- `src/lib/booking-repository.ts` — Single repository interface with `LocalBookingRepository` (default, persisted in `localStorage` + synced across tabs via `BroadcastChannel`).
- `supabase/001_schema.sql` — Tables including half-open `int4range` `[from, to)` and `btree_gist` exclusion constraint to stop double-booking at the database level.
- `supabase/002_rpc.sql` — Atomic `create_seat_hold`, idempotent `confirm_booking`, `release_held_booking`, `cancel_booking`, and non-PII `get_pnr_status`.
- `supabase/003_rls.sql` — Row Level Security policies scoping private data to `auth.uid()`.
- `supabase/004_seed.sql` — Seed data for stations, fare rules, and a starter sample train.

### Switching to Supabase Free

1. Create a free project at [supabase.com](https://supabase.com).
2. Run `supabase/001_schema.sql`, `002_rpc.sql`, `003_rls.sql`, and `004_seed.sql` in order in the SQL Editor.
3. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Implement a `SupabaseBookingRepository` matching `BookingRepository` in `src/lib/booking-repository.ts`.

## Deploying to Vercel Hobby (₹0)

Push to GitHub and import into Vercel Hobby (non-commercial personal portfolio use only). Zero environment variables are needed for local demo mode.

