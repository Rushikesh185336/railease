"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Filter, Info, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { SearchCard } from "@/components/SearchCard";
import { AvailabilityBadge } from "@/components/StatusBadge";
import { StepProgress } from "@/components/StepProgress";
import { bookingRepo } from "@/lib/booking-repository";
import { CLASS_ORDER } from "@/lib/seed-data";
import type { ClassCode, QuotaCode, TrainSearchResult } from "@/lib/types";
import {
  addDays,
  cn,
  formatDuration,
  formatINR,
  formatShortDate,
  getTodayIST,
  timeToMinutes,
} from "@/lib/utils";

type SortKey = "departure" | "duration" | "fare";
type DepWindow = "ALL" | "EARLY" | "MORNING" | "AFTERNOON" | "NIGHT";

const DEP_WINDOWS: Array<{ id: DepWindow; label: string; range: string }> = [
  { id: "ALL", label: "Any time", range: "" },
  { id: "EARLY", label: "Early", range: "00:00–06:00" },
  { id: "MORNING", label: "Morning", range: "06:00–12:00" },
  { id: "AFTERNOON", label: "Afternoon", range: "12:00–18:00" },
  { id: "NIGHT", label: "Evening/Night", range: "18:00–24:00" },
];

function matchesDepWindow(hhmm: string, win: DepWindow): boolean {
  if (win === "ALL") return true;
  const mins = timeToMinutes(hhmm);
  if (win === "EARLY") return mins < 360;
  if (win === "MORNING") return mins >= 360 && mins < 720;
  if (win === "AFTERNOON") return mins >= 720 && mins < 1080;
  return mins >= 1080;
}

function getMinFare(res: TrainSearchResult, classFilter: string): number {
  const list =
    classFilter === "ALL"
      ? res.classes
      : res.classes.filter((c) => c.classCode === classFilter);
  if (list.length === 0) return Infinity;
  return Math.min(...list.map((c) => c.farePerSeat));
}

function TrainsResultsInner() {
  const searchParams = useSearchParams();
  const { syncVersion } = useAuth();

  const from = (searchParams.get("from") || "PUNE").toUpperCase();
  const to = (searchParams.get("to") || "CSTM").toUpperCase();
  const date = searchParams.get("date") || addDays(getTodayIST(), 2);
  const initialClass = (searchParams.get("class") || "ALL").toUpperCase();
  const quota = ((searchParams.get("quota") || "GN").toUpperCase() === "SS"
    ? "SS"
    : "GN") as QuotaCode;

  const [classFilter, setClassFilter] = useState<string>(initialClass);
  const [depWindow, setDepWindow] = useState<DepWindow>("ALL");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("departure");
  const [showFilters, setShowFilters] = useState(false);

  const rawResults = useMemo(() => {
    void syncVersion;
    return bookingRepo.searchTrains({ fromCode: from, toCode: to, serviceDate: date, quota });
  }, [from, to, date, quota, syncVersion]);

  const filtered = useMemo(() => {
    const out = rawResults.filter((item) => {
      if (!matchesDepWindow(item.fromStop.departureTime!, depWindow)) return false;
      if (classFilter !== "ALL" && !item.classes.some((c) => c.classCode === classFilter)) {
        return false;
      }
      if (availableOnly) {
        const relevant =
          classFilter === "ALL"
            ? item.classes
            : item.classes.filter((c) => c.classCode === classFilter);
        if (!relevant.some((c) => c.availableSeats > 0)) return false;
      }
      return true;
    });

    return [...out].sort((a, b) => {
      if (sortBy === "duration") return a.durationMinutes - b.durationMinutes;
      if (sortBy === "fare") return getMinFare(a, classFilter) - getMinFare(b, classFilter);
      return a.fromStop.departureTime!.localeCompare(b.fromStop.departureTime!);
    });
  }, [rawResults, depWindow, classFilter, availableOnly, sortBy]);

  const fromStation = bookingRepo.getStation(from);
  const toStation = bookingRepo.getStation(to);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <StepProgress currentStep={1} />

      <SearchCard
        key={`${from}-${to}-${date}-${initialClass}-${quota}`}
        initialFrom={from}
        initialTo={to}
        initialDate={date}
        initialClass={initialClass}
        initialQuota={quota}
        compact
      />

      {/* Route heading + sort controls */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {fromStation?.city || from} → {toStation?.city || to}
          </h1>
          <p className="text-sm text-slate-600">
            {formatShortDate(date)} · {filtered.length} sample train{filtered.length === 1 ? "" : "s"}
            {quota === "SS" ? " · Senior Citizen demo discount (−20%)" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className="btn-secondary md:hidden"
            aria-expanded={showFilters}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            Filters
          </button>

          <label htmlFor="sort-select" className="sr-only">
            Sort trains by
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="input-field w-auto min-w-[180px] font-semibold"
          >
            <option value="departure">Sort: Earliest departure</option>
            <option value="duration">Sort: Shortest duration</option>
            <option value="fare">Sort: Lowest sample fare</option>
          </select>
        </div>
      </div>

      {/* Filters & Results Grid */}
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
        {/* Sidebar Filters */}
        <aside
          className={cn(
            "md:col-span-3 md:block",
            showFilters ? "block" : "hidden"
          )}
        >
          <div className="card space-y-5 p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                Filters
              </h2>
              <button
                type="button"
                onClick={() => {
                  setClassFilter("ALL");
                  setDepWindow("ALL");
                  setAvailableOnly(false);
                }}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Reset
              </button>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Departure time
              </p>
              <div className="flex flex-col gap-1.5">
                {DEP_WINDOWS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setDepWindow(w.id)}
                    className={cn(
                      "flex min-h-[40px] items-center justify-between rounded-lg border px-3 text-left text-xs font-semibold transition-colors",
                      depWindow === w.id
                        ? "border-primary bg-primary-light text-primary"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <span>{w.label}</span>
                    <span className="font-normal text-slate-500">{w.range}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Class
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setClassFilter("ALL")}
                  className={cn(
                    "min-h-[36px] rounded-lg border px-3 text-xs font-semibold",
                    classFilter === "ALL"
                      ? "border-primary bg-primary text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  All
                </button>
                {CLASS_ORDER.map((c: ClassCode) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setClassFilter(c)}
                    className={cn(
                      "min-h-[36px] rounded-lg border px-3 text-xs font-semibold",
                      classFilter === c
                        ? "border-primary bg-primary text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-primary"
              />
              Show available seats only
            </label>

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">Plain-language statuses</p>
              <p className="mt-1">
                <strong>Available</strong> = instant demo seat selection.{" "}
                <strong>Few left</strong> = under 25% free.{" "}
                <strong>Waitlist (Demo)</strong> = all seats full; shown read-only in v1.
              </p>
            </div>
          </div>
        </aside>

        {/* Results list */}
        <div className="space-y-4 md:col-span-9">
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Timings and fares are <strong>sample data</strong> inspired by CC0 schedules. Live
              running status is excluded from v1.
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="card p-8 text-center">
              <h2 className="text-lg font-bold text-slate-900">No matching sample trains</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Try clearing filters, or pick one of the seeded corridors like Pune → Mumbai,
                Pune → Delhi, Mumbai → Delhi, Mumbai → Ahmedabad, or Delhi → Jaipur.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setClassFilter("ALL");
                    setDepWindow("ALL");
                    setAvailableOnly(false);
                  }}
                  className="btn-secondary"
                >
                  Clear filters
                </button>
                <Link
                  href={`/trains?from=PUNE&to=CSTM&date=${date}&class=ALL&quota=${quota}`}
                  className="btn-primary"
                >
                  View Pune → Mumbai
                </Link>
              </div>
            </div>
          ) : (
            filtered.map((item) => {
              const overnight = item.toStop.dayOffset > item.fromStop.dayOffset;
              return (
                <article key={item.train.id} className="card p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                          {item.train.trainNumber}
                        </span>
                        <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                          {item.train.name}
                        </h2>
                        <span className="text-xs font-medium text-slate-500">
                          {item.train.trainType}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <div>
                          <p className="text-xl font-bold text-slate-900">
                            {item.fromStop.departureTime}
                          </p>
                          <p className="text-xs font-medium text-slate-600">
                            {item.fromStation.code} · {formatShortDate(item.serviceDate)}
                          </p>
                        </div>

                        <div className="flex flex-col items-center px-2">
                          <span className="text-xs font-semibold text-slate-600">
                            {formatDuration(item.durationMinutes)}
                          </span>
                          <div className="my-1 flex items-center gap-1 text-slate-400">
                            <span className="h-px w-10 bg-slate-300" aria-hidden="true" />
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {Math.round(item.distanceKm)} km
                          </span>
                        </div>

                        <div>
                          <p className="text-xl font-bold text-slate-900">
                            {item.toStop.arrivalTime}
                            {overnight && (
                              <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 align-middle text-[10px] font-bold text-amber-900">
                                +{item.toStop.dayOffset - item.fromStop.dayOffset}d
                              </span>
                            )}
                          </p>
                          <p className="text-xs font-medium text-slate-600">
                            {item.toStation.code} · {formatShortDate(item.arrivalDate)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* All classes shown directly on card — zero extra taps */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {item.classes.map((cls) => {
                      const canBook = cls.availableSeats > 0;
                      const selectHref = `/trains/${item.train.id}?from=${from}&to=${to}&date=${date}&class=${cls.classCode}&quota=${quota}`;
                      return canBook ? (
                        <Link
                          key={cls.classCode}
                          href={selectHref}
                          className={cn(
                            "flex min-h-[82px] flex-col justify-between rounded-xl border p-3 transition-all hover:border-primary hover:bg-primary-light/50",
                            classFilter === cls.classCode
                              ? "border-primary bg-primary-light/40"
                              : "border-slate-200 bg-slate-50/70"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {cls.classCode}
                              <span className="ml-1.5 text-xs font-medium text-slate-600">
                                {cls.className}
                              </span>
                            </span>
                            <span className="text-sm font-bold text-primary">
                              {formatINR(cls.farePerSeat)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <AvailabilityBadge
                              status={cls.status}
                              availableSeats={cls.availableSeats}
                              demoWaitlistNumber={cls.demoWaitlistNumber}
                            />
                            <span className="text-xs font-semibold text-primary">Select →</span>
                          </div>
                        </Link>
                      ) : (
                        <div
                          key={cls.classCode}
                          className="flex min-h-[82px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 opacity-85"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-700">
                              {cls.classCode}
                              <span className="ml-1.5 text-xs font-medium text-slate-500">
                                {cls.className}
                              </span>
                            </span>
                            <span className="text-sm font-bold text-slate-600">
                              {formatINR(cls.farePerSeat)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <AvailabilityBadge
                              status={cls.status}
                              availableSeats={cls.availableSeats}
                              demoWaitlistNumber={cls.demoWaitlistNumber}
                            />
                            <span className="text-[11px] font-medium text-slate-500">
                              Demo view-only
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default function TrainsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-600">
          Loading sample trains…
        </div>
      }
    >
      <TrainsResultsInner />
    </Suspense>
  );
}

