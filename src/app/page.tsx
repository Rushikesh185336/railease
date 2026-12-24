"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ShieldCheck, SlidersHorizontal, Users } from "lucide-react";
import { SearchCard } from "@/components/SearchCard";
import { POPULAR_ROUTES } from "@/lib/seed-data";
import { addDays, DEMO_SAMPLE_PNR, getTodayIST } from "@/lib/utils";

const IMPROVEMENTS = [
  {
    icon: SlidersHorizontal,
    title: "All classes at a glance",
    desc: "Seats left and sample fares sit right on every train card—no extra taps to compare.",
  },
  {
    icon: Clock,
    title: "10-minute seat hold",
    desc: "Pick exact berths first, then enter passengers calmly with a live countdown.",
  },
  {
    icon: Users,
    title: "Saved passengers",
    desc: "One-tap add for frequent travellers, plus validation that never wipes your form.",
  },
  {
    icon: ShieldCheck,
    title: "Safe demo mode",
    desc: "No Aadhaar, no card numbers, no real tickets. Uses made-up data and test payment buttons.",
  },
];

export default function HomePage() {
  const defaultDate = addDays(getTodayIST(), 2);

  return (
    <div>
      {/* Hero section */}
      <section className="bg-primary px-4 pb-20 pt-10 text-white sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-5xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Portfolio redesign · 5 clear steps on mobile
          </div>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
            Book a train ticket without the clutter.
          </h1>
          <p className="mt-3 max-w-2xl text-base text-primary-muted sm:text-lg">
            Search by city or code, compare every class immediately, hold your exact seat for 10
            minutes, and check out in demo mode.
          </p>
        </div>
      </section>

      {/* Main single Search Card pulled up over hero */}
      <section className="-mt-12 px-4 sm:px-6" aria-label="Search trains">
        <div className="mx-auto max-w-5xl">
          <SearchCard initialFrom="PUNE" initialTo="CSTM" initialDate={defaultDate} />
        </div>
      </section>

      {/* Popular sample routes */}
      <section className="mx-auto mt-12 max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Popular sample routes</h2>
            <p className="text-sm text-slate-600">
              Tap a route to jump straight to sample trains and live demo availability.
            </p>
          </div>
          <Link
            href={`/pnr?pnr=${DEMO_SAMPLE_PNR}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Check sample PNR {DEMO_SAMPLE_PNR}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_ROUTES.map((route) => {
            const href = `/trains?from=${route.from}&to=${route.to}&date=${defaultDate}&class=ALL&quota=GN`;
            return (
              <Link
                key={route.label}
                href={href}
                className="group flex min-h-[72px] items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-primary hover:shadow"
              >
                <div>
                  <p className="font-bold text-slate-900 group-hover:text-primary">{route.label}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{route.note}</p>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* What this redesign fixes */}
      <section className="mx-auto mt-14 max-w-5xl px-4 sm:px-6">
        <h2 className="text-xl font-bold text-slate-900">What RailEase fixes</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {IMPROVEMENTS.map((item) => (
            <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary-light text-primary">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Reviewer helper callout */}
      <section className="mx-auto mt-12 max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-primary-muted bg-primary-light p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-primary">Testing segment sharing?</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-700">
              Try searching <strong>Pune → Lonavala</strong> or <strong>Lonavala → Mumbai</strong>{" "}
              on <em>Deccan Queen SF Express (12124)</em>. Dashed blue seats are free on your segment
              even if booked on another leg—enforced with half-open <code>[from, to)</code> ranges.
            </p>
          </div>
          <Link
            href={`/trains?from=LNL&to=CSTM&date=${defaultDate}&class=CC&quota=GN`}
            className="btn-primary shrink-0"
          >
            Try Lonavala → Mumbai
          </Link>
        </div>
      </section>
    </div>
  );
}

