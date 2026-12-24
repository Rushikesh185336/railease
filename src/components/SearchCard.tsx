"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Calendar, Search } from "lucide-react";
import { FARE_RULES, CLASS_ORDER } from "@/lib/seed-data";
import type { ClassCode, QuotaCode } from "@/lib/types";
import { addDays, getTodayIST } from "@/lib/utils";
import { StationInput } from "./StationInput";

interface SearchCardProps {
  initialFrom?: string;
  initialTo?: string;
  initialDate?: string;
  initialClass?: string;
  initialQuota?: QuotaCode;
  compact?: boolean;
}

export function SearchCard({
  initialFrom = "PUNE",
  initialTo = "CSTM",
  initialDate,
  initialClass = "ALL",
  initialQuota = "GN",
  compact = false,
}: SearchCardProps) {
  const router = useRouter();
  const today = getTodayIST();
  const maxDate = addDays(today, 60);

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [date, setDate] = useState(initialDate || addDays(today, 2));
  const [cls, setCls] = useState<string>(initialClass);
  const [quota, setQuota] = useState<QuotaCode>(initialQuota);
  const [errors, setErrors] = useState<{ from?: string; to?: string; date?: string }>({});

  const handleSwap = () => {
    setFrom(to);
    setTo(from);
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!from) nextErrors.from = "Pick a boarding station (e.g., Pune or PUNE).";
    if (!to) nextErrors.to = "Pick a destination station (e.g., Mumbai or CSMT).";
    if (from && to && from === to) {
      nextErrors.to = "Destination must be different from the boarding station.";
    }
    if (!date) nextErrors.date = "Choose a travel date.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const params = new URLSearchParams({
      from,
      to,
      date,
      class: cls,
      quota,
    });
    router.push(`/trains?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={compact ? "card p-4" : "card p-5 sm:p-6"}
      noValidate
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
        {/* From + Swap + To */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start md:col-span-6">
          <StationInput
            label="From"
            value={from}
            onChange={(val) => {
              setFrom(val);
              setErrors((prev) => ({ ...prev, from: undefined }));
            }}
            placeholder="City or code (e.g. Pune)"
            error={errors.from}
          />
          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap boarding and destination stations"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-full border border-slate-300 bg-white text-primary transition-colors hover:bg-primary-light sm:mt-6 sm:self-start"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <StationInput
            label="To"
            value={to}
            onChange={(val) => {
              setTo(val);
              setErrors((prev) => ({ ...prev, to: undefined }));
            }}
            placeholder="City or code (e.g. Mumbai)"
            error={errors.to}
          />
        </div>

        {/* Date */}
        <div className="md:col-span-2">
          <label
            htmlFor="search-date"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
          >
            Date
          </label>
          <div className="relative">
            <Calendar
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              id="search-date"
              type="date"
              value={date}
              min={today}
              max={maxDate}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className="input-field pl-9 font-medium"
            />
          </div>
          {errors.date && (
            <p role="alert" className="mt-1 text-xs font-medium text-red-700">
              {errors.date}
            </p>
          )}
        </div>

        {/* Class */}
        <div className="md:col-span-2">
          <label
            htmlFor="search-class"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
          >
            Class
          </label>
          <select
            id="search-class"
            value={cls}
            onChange={(e) => setCls(e.target.value)}
            className="input-field font-medium"
          >
            <option value="ALL">All classes</option>
            {CLASS_ORDER.map((code: ClassCode) => (
              <option key={code} value={code}>
                {code} — {FARE_RULES[code].className}
              </option>
            ))}
          </select>
        </div>

        {/* Quota */}
        <div className="md:col-span-2">
          <label
            htmlFor="search-quota"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
          >
            Quota
          </label>
          <select
            id="search-quota"
            value={quota}
            onChange={(e) => setQuota(e.target.value as QuotaCode)}
            className="input-field font-medium"
          >
            <option value="GN">General</option>
            <option value="SS">Senior (−20% demo)</option>
          </select>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-600">
          Sample schedules inspired by public CC0 data. Tatkal &amp; live running status are out of scope for v1.
        </p>
        <button type="submit" className="btn-primary w-full sm:w-auto sm:min-w-[180px]">
          <Search className="h-4 w-4" aria-hidden="true" />
          Search trains
        </button>
      </div>
    </form>
  );
}
