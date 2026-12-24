# RailEase — Refined Free Build Plan

> **Unofficial concept. Not affiliated with IRCTC. No real tickets.**

A mobile-first train booking redesign built to run at ₹0 with Next.js, TypeScript, Tailwind CSS, and either **local demo mode** (default, runs immediately with zero setup) or **Supabase Free** (SQL migrations, atomic RPCs, and RLS included in `supabase/`).

## Ground Rules

- Original brand name and logo (**RailEase**). No IRCTC or Indian Railways logos.
- Persistent disclaimer on every page and on printed/PDF tickets: `"Unofficial concept. Not affiliated with IRCTC. No real tickets."`
- Never ask for IRCTC logins, Aadhaar numbers, or card details. Fake passenger data only.
- Sample train schedules inspired by public `datameet/railways` (CC0, ~2016) routes, clearly labeled as sample data. No scraping.

## Key Architectural Choices

1. **Repository adapter (`lib/booking-repository.ts`)**: UI components call a single interface backed by `LocalBookingRepository` (default, persisted in `localStorage` with `BroadcastChannel` cross-tab sync) and ready to swap to Supabase RPCs using the exact same contract.
2. **Half-open stop ranges (`[from_order, to_order)`)**: Enforced both in TypeScript and in `supabase/001_schema.sql` (`btree_gist` exclusion constraint) so a passenger boarding at stop 4 can occupy the exact seat vacated by a passenger alighting at stop 4.
3. **Atomic hold lifecycle**: Release expired holds → calculate server-side fare → insert booking → insert `seat_allocations` inside a single transaction/RPC (`create_seat_hold`). Postgres error `23P01` maps cleanly to `SEAT_UNAVAILABLE`.
4. **Idempotent demo payment**: Confirming an already-confirmed booking returns the existing PNR instead of duplicating or failing. Payment failure or timeout releases seats while keeping passenger form drafts intact.
5. **All-or-nothing cancellation in v1**: Cancelling a booking releases all its `seat_allocations` immediately.
6. **Overnight `day_offset`**: Each stop tracks `day_offset` (0, 1, 2) for accurate durations, departure filters, and arrival dates on multi-day routes like Pune → Delhi.
7. **Non-PII PNR lookup**: Public PNR lookup calls a narrow function returning only train, route, date, class, coach/seat labels, status, and passenger count—no names or emails.
8. **Guest-first browsing**: Users search, filter, sort, and inspect seats without logging in. Sign-in (or 1-click demo login) is prompted only when holding seats, preserving their selection.

## Design System

- **Primary**: `#0F4C81` (deep rail blue) — high contrast against white (`> 8.6:1`)
- **Accent**: `#B45309` (warm signal amber) — high contrast against white (`> 5.0:1`)
- **Neutral**: Slate surface & ink hierarchy with `>= 4.5:1` text contrast
- **Font**: Inter
- **Spacing**: 8 px grid
- **Touch targets**: Minimum `44px` height on all interactive buttons and controls

## 5-Step Booking Flow

1. **Search trains** — From/To city or code autocomplete, swap, date picker, class, demo quota
2. **Pick a seat** — Accessible coach map with berth labels, legends, and availability badges
3. **Hold for 10 minutes** — Prompt sign-in if guest; lock seats with persistent countdown timer
4. **Passenger details** — Up to 6 passengers, saved passengers with one-tap add, inline validation that preserves data
5. **Demo payment → Ticket** — Test success/failure buttons (no card fields), idempotent PNR issue, printable PDF with disclaimer

## Launch Checklist

- [x] `"Unofficial concept"` notice on every page and printed/PDF ticket
- [x] Original RailEase name and logo (no IRCTC / Indian Railways branding)
- [x] No card, Aadhaar, or IRCTC password fields
- [ ] Half-open `stop_range` verified (`[1,4)` and `[4,7)` allowed; `[2,5)` blocked)
- [ ] Two tabs/browsers cannot hold overlapping segments on the same seat
- [ ] Double-click on Demo Pay (Success) is idempotent
- [ ] Cancelled seat is immediately re-bookable
- [ ] Passenger form data survives errors and hold expiry
- [ ] Keyboard navigation works across coach map, forms, and dialogs (Lighthouse Accessibility ≥ 90)
- [ ] Demo reviewer login works in one click
- [ ] Live Supabase deploy verified with `supabase/*.sql` (optional for local demo)

