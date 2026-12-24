# AGENTS.md — RailEase

## 1. Project overview

RailEase is an unofficial, non-commercial train booking redesign concept (**not affiliated with IRCTC; no real tickets**) demonstrating a 5-step mobile-first flow: Search → Pick seat → 10-minute hold → Passengers → Demo payment & printable PNR ticket.

- **Stack:** Next.js `14.2.25` (App Router), React `18.3.1`, TypeScript `5.7.2` (`strict: true`), Tailwind CSS `3.4.17`, `lucide-react`, `clsx`, `tailwind-merge`. Optional Supabase Free SQL mirror in `supabase/`.
- **Data mode:** Local demo mode by default (`localStorage` + `BroadcastChannel` cross-tab sync). Env template in `.env.example` (`NEXT_PUBLIC_DATA_MODE=local`).
- **Main folders:**
  - `src/app/` — App Router pages (`page.tsx`, `trains/`, `book/[bookingId]/`, `ticket/[pnr]/`, `bookings/`, `pnr/`, `login/`, `layout.tsx`, `globals.css`).
  - `src/components/` — Shared UI (`AppShell`, `AuthProvider`, `AuthModal`, `CoachMap`, `HoldTimer`, `Logo`, `SearchCard`, `StationInput`, `StatusBadge`, `StepProgress`).
  - `src/lib/` — Types (`types.ts`), helpers (`utils.ts`), sample dataset (`seed-data.ts`), and local repository (`booking-repository.ts`).
  - `supabase/` — SQL migrations and seed (`001_schema.sql`, `002_rpc.sql`, `003_rls.sql`, `004_seed.sql`).

## 2. Commands

Confirmed from `package.json` and `README.md`:

- **Install:** `npm install`
- **Dev server:** `npm run dev` (`next dev`, opens `http://localhost:3000`)
- **Build:** `npm run build` (`next build`)
- **Start production server:** `npm start` (`next start`)
- **Lint:** `npm run lint` (`next lint` — note: no `.eslintrc.*` file exists yet, so first run may prompt)
- **Typecheck:** `npm run typecheck` (`tsc --noEmit`)
- **Test:** unknown (no `test` script or test runner in `package.json`)

## 3. Conventions

- **Safety & ground rules:** Keep the `"Unofficial concept. Not affiliated with IRCTC. No real tickets."` disclaimer on every page and in print/PDF output. Never add IRCTC/Indian Railways logos, Aadhaar/ID fields, real card/UPI fields, or real password requirements.
- **Imports & TypeScript:** Strict mode (`strict: true`). Use the `@/*` path alias mapped to `./src/*`.
- **Next.js App Router:** Mark interactive components/pages with `"use client"` and wrap any component calling `useSearchParams()` in `<Suspense>`.
- **Booking & concurrency logic:** Route data access through `bookingRepo` in `src/lib/booking-repository.ts` (mirrors `supabase/002_rpc.sql`). Use half-open stop ranges `[fromStopOrder, toStopOrder)` via `halfOpenRangesOverlap` and Postgres `int4range(..., '[)')`. Keep holds atomic (release expired holds before checking conflicts), payment confirmation idempotent, cancellations all-or-nothing, and public PNR lookups non-PII.
- **Dates & time zones:** Use `Asia/Kolkata` (`YYYY-MM-DD`) via `getTodayIST()` for service dates; handle overnight trains with `dayOffset` and `computeDurationMinutes()`. Store `holdExpiresAt` as ISO UTC and fire `onExpire` once (stop intervals at `0`).
- **Draft recovery & auth UX:** Allow guest browsing/seat inspection; prompt login only when holding seats while preserving selection/passenger drafts in `sessionStorage`.
- **Styling & accessibility:** Use Tailwind theme tokens (`primary` `#0F4C81`, `accent` `#B45309`, `font-sans` Inter) and 44 px minimum touch targets (`min-h-[44px]`). Avoid overriding `@layer utilities` buttons (`btn-primary`, etc.) with conflicting color classes. Use real `<button>` elements with full `aria-label`, `aria-pressed`, and non-color cues (symbols/text/borders). Preserve disclaimers by applying `.no-print` only to chrome/controls, not the banner or ticket notice.

## 4. Avoiding repeat errors

- Read `MISTAKES.md` before fixing a bug or changing code.
- If the same command or fix fails twice, stop, explain the likely cause, and ask the user.
- Never say something works until you have run a test or build and it passed. If you cannot run it, say so.
- Change only what the task needs.
- When the user corrects you, or you find your own mistake, add one line to `MISTAKES.md`: what went wrong and what to do instead.

