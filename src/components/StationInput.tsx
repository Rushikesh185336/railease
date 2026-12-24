"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import { bookingRepo } from "@/lib/booking-repository";
import type { Station } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StationInputProps {
  label: string;
  value: string; // station code
  onChange: (code: string) => void;
  placeholder?: string;
  error?: string;
}

export function StationInput({
  label,
  value,
  onChange,
  placeholder = "City or station code",
  error,
}: StationInputProps) {
  const inputId = useId();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedStation = value ? bookingRepo.getStation(value) : undefined;
  const [query, setQuery] = useState(
    selectedStation ? `${selectedStation.city} (${selectedStation.code})` : ""
  );
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const st = value ? bookingRepo.getStation(value) : undefined;
    setQuery(st ? `${st.city} (${st.code})` : "");
  }, [value]);

  const suggestions = open ? bookingRepo.searchStations(value && query.includes(`(${value})`) ? "" : query) : [];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        const st = value ? bookingRepo.getStation(value) : undefined;
        setQuery(st ? `${st.city} (${st.code})` : "");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [value]);

  const selectStation = (st: Station) => {
    onChange(st.code);
    setQuery(`${st.city} (${st.code})`);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(suggestions.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && open && suggestions[activeIndex]) {
      e.preventDefault();
      selectStation(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex-1">
      <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
        {label}
      </label>
      <div className="relative">
        <MapPin
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => {
            setOpen(true);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
            if (e.target.value === "") onChange("");
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            "input-field pl-9 pr-9 font-medium",
            error && "border-red-600 focus:border-red-600 focus:ring-red-200"
          )}
        />
        {query && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              setQuery("");
              onChange("");
              setOpen(true);
            }}
            className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {suggestions.length === 0 ? (
            <li className="px-3 py-3 text-sm text-slate-600">
              No matching sample stations. Try Pune, Mumbai, Delhi, Ahmedabad, Jaipur, Lonavala, Surat, or Kota.
            </li>
          ) : (
            suggestions.map((st, idx) => (
              <li
                key={st.code}
                role="option"
                aria-selected={value === st.code}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectStation(st);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={cn(
                  "flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                  idx === activeIndex ? "bg-primary-light" : "hover:bg-slate-50"
                )}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{st.name}</p>
                  <p className="text-xs text-slate-600">
                    {st.city}, {st.state}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                  {st.code}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

