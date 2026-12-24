"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { BookingStatusBadge } from "@/components/StatusBadge";
import { bookingRepo } from "@/lib/booking-repository";
import type { PnrStatusResult } from "@/lib/types";
import { DEMO_SAMPLE_PNR, formatFullDate, formatINR, getClassName, getQuotaLabel } from "@/lib/utils";

function PnrLookupInner() {
  const searchParams = useSearchParams();
  const initialPnr = searchParams.get("pnr") || "";

  const [query, setQuery] = useState(initialPnr);
  const [result, setResult] = useState<PnrStatusResult | null>(null);
  const [error, setError] = useState("");

  const runLookup = (pnrText: string) => {
    const clean = pnrText.trim().toUpperCase();
    if (clean.length < 4) {
      setError("Enter a valid demo PNR (for example, RE48K2M7Q9).");
      setResult(null);
      return;
    }
    const res = bookingRepo.getPnrStatus(clean);
    if (!res.ok) {
      setError(res.message);
      setResult(null);
      return;
    }
    setError("");
    setResult(res.data);
  };

  useEffect(() => {
    if (initialPnr) runLookup(initialPnr);
  }, [initialPnr]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(query);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">Demo PNR Status</h1>
      <p className="mt-1 text-sm text-slate-600">
        Look up a RailEase demo PNR. Returns only non-personal trip details (no names or emails).
      </p>

      <form onSubmit={handleSubmit} className="card mt-6 p-5" noValidate>
        <label htmlFor="pnr-input" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
          Demo PNR number
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="pnr-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
            placeholder="e.g. RE48K2M7Q9"
            className="input-field font-mono font-bold uppercase tracking-wider"
          />
          <button type="submit" className="btn-primary shrink-0">
            <Search className="h-4 w-4" aria-hidden="true" />
            Check status
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuery(DEMO_SAMPLE_PNR);
            runLookup(DEMO_SAMPLE_PNR);
          }}
          className="mt-3 text-xs font-semibold text-primary hover:underline"
        >
          Try sample PNR: {DEMO_SAMPLE_PNR}
        </button>

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </p>
        )}
      </form>

      {result && (
        <article className="card mt-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Demo PNR</p>
              <p className="font-mono text-2xl font-bold text-primary">{result.pnr}</p>
            </div>
            <BookingStatusBadge status={result.status} />
          </div>

          <h2 className="mt-4 text-lg font-bold text-slate-900">
            {result.trainNumber} · {result.trainName}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-700">
            <span>
              <strong>{result.departureTime}</strong> {result.fromCity} ({result.fromStationCode})
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>
              <strong>{result.arrivalTime}</strong> {result.toCity} ({result.toStationCode})
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Departs {formatFullDate(result.serviceDate)} · Arrives {formatFullDate(result.arrivalDate)}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Class</dt>
              <dd className="font-semibold text-slate-900">
                {result.classCode} ({getClassName(result.classCode)})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Quota</dt>
              <dd className="font-semibold text-slate-900">{getQuotaLabel(result.quota)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Demo Fare</dt>
              <dd className="font-semibold text-primary">{formatINR(result.totalFare)}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-slate-500">
                Coach &amp; Seats ({result.seatCount} passenger{result.seatCount === 1 ? "" : "s"})
              </dt>
              <dd className="mt-0.5 font-mono font-bold text-slate-900">
                {result.seats.join(", ")}
              </dd>
            </div>
          </dl>
        </article>
      )}
    </div>
  );
}

export default function PnrPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-slate-600">
          Loading PNR lookup…
        </div>
      }
    >
      <PnrLookupInner />
    </Suspense>
  );
}

