"use client";

import React, { useState } from "react";
import { Info } from "lucide-react";
import type { CoachView, SeatAvailability } from "@/lib/types";
import { cn, formatINR, getBerthLabel } from "@/lib/utils";

interface CoachMapProps {
  coaches: CoachView[];
  selectedSeatIds: string[];
  onToggleSeat: (seatId: string) => void;
  farePerSeat: number;
  maxSeats?: number;
}

export function CoachMap({
  coaches,
  selectedSeatIds,
  onToggleSeat,
  farePerSeat,
  maxSeats = 6,
}: CoachMapProps) {
  const [activeCoachIdx, setActiveCoachIdx] = useState(0);
  const safeIdx = Math.min(activeCoachIdx, Math.max(0, coaches.length - 1));
  const current = coaches[safeIdx];

  if (!current) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
        No coaches available for this class on the selected sample train.
      </div>
    );
  }

  const isChairCar = current.coach.classCode === "2S" || current.coach.classCode === "CC";
  const hasSharedSeats = current.seats.some((s) => s.sharedOtherLeg);

  const renderSeatButton = (item: SeatAvailability) => {
    const selected = selectedSeatIds.includes(item.seat.id);
    const unavailable = item.state === "booked" || item.state === "held";
    const limitReached = !selected && selectedSeatIds.length >= maxSeats;
    const berthName = getBerthLabel(item.seat.berthType);

    const statusWord = selected
      ? "Selected"
      : item.state === "booked"
      ? "Booked"
      : item.state === "held"
      ? "Temporarily held"
      : item.sharedOtherLeg
      ? "Available for your segment (booked on another leg)"
      : "Available";

    return (
      <button
        key={item.seat.id}
        type="button"
        disabled={unavailable || limitReached}
        aria-pressed={selected}
        aria-label={`Coach ${current.coach.coachCode}, Seat ${item.seat.seatNumber}, ${berthName}, ${statusWord}, ${formatINR(farePerSeat)}`}
        onClick={() => onToggleSeat(item.seat.id)}
        className={cn(
          "relative flex min-h-[56px] w-full flex-col items-center justify-center rounded-lg border-2 px-1.5 py-2 text-center transition-all",
          selected && "border-primary bg-primary text-white shadow-sm",
          !selected &&
            item.state === "available" &&
            !item.sharedOtherLeg &&
            "border-emerald-300 bg-emerald-50 text-emerald-950 hover:border-primary hover:bg-primary-light",
          !selected &&
            item.state === "available" &&
            item.sharedOtherLeg &&
            "border-dashed border-sky-500 bg-sky-50 text-sky-950 hover:border-primary hover:bg-primary-light",
          item.state === "held" &&
            "cursor-not-allowed border-amber-300 bg-amber-50 text-amber-900 opacity-85",
          item.state === "booked" &&
            "cursor-not-allowed border-slate-300 bg-slate-100 text-slate-500",
          limitReached && item.state === "available" && "cursor-not-allowed opacity-50"
        )}
      >
        <span className="text-sm font-bold leading-none">{item.seat.seatNumber}</span>
        <span
          className={cn(
            "mt-1 text-[10px] font-semibold uppercase tracking-wide leading-none",
            selected ? "text-primary-muted" : "opacity-80"
          )}
        >
          {item.seat.berthType}
        </span>
        {/* Non-color status symbol */}
        <span
          aria-hidden="true"
          className="absolute right-1 top-0.5 text-[10px] font-bold leading-none"
        >
          {selected ? "✓" : item.state === "booked" ? "×" : item.state === "held" ? "◷" : ""}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Coach selector tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select coach">
        {coaches.map((c, idx) => (
          <button
            key={c.coach.id}
            type="button"
            role="tab"
            aria-selected={idx === safeIdx}
            onClick={() => setActiveCoachIdx(idx)}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors",
              idx === safeIdx
                ? "border-primary bg-primary text-white"
                : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
            )}
          >
            <span>Coach {c.coach.coachCode}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-bold",
                idx === safeIdx ? "bg-white/20 text-white" : "bg-emerald-50 text-emerald-800"
              )}
            >
              {c.availableCount} free
            </span>
          </button>
        ))}
      </div>

      {/* Legend (uses text + border style + symbols, never color alone) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border-2 border-emerald-400 bg-emerald-50" aria-hidden="true" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border-2 border-primary bg-primary text-center text-[10px] font-bold leading-3 text-white" aria-hidden="true">
            ✓
          </span>
          Selected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border-2 border-amber-300 bg-amber-50 text-center text-[10px] font-bold leading-3 text-amber-900" aria-hidden="true">
            ◷
          </span>
          Held (10m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-4 rounded border-2 border-slate-300 bg-slate-100 text-center text-[10px] font-bold leading-3 text-slate-500" aria-hidden="true">
            ×
          </span>
          Booked
        </span>
        {hasSharedSeats && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-4 w-4 rounded border-2 border-dashed border-sky-500 bg-sky-50" aria-hidden="true" />
            Free for your leg
          </span>
        )}
      </div>

      {hasSharedSeats && (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
          <p>
            <strong>Segment-sharing demo:</strong> Dashed blue seats are booked on a different leg
            of this train (e.g., before you board or after you get off). Half-open stop ranges let
            them be safely resold for your segment.
          </p>
        </div>
      )}

      {/* Berth grid */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span>{isChairCar ? "Window · Middle · Aisle" : "Sleeper Bay Layout"}</span>
          <span>Coach {current.coach.coachCode} ({current.coach.classCode})</span>
        </div>

        {isChairCar ? (
          <div className="space-y-2.5">
            {Array.from({ length: Math.ceil(current.seats.length / 6) }, (_, rowIdx) => {
              const rowSeats = current.seats.slice(rowIdx * 6, rowIdx * 6 + 6);
              return (
                <div key={rowIdx} className="grid grid-cols-7 items-center gap-2">
                  {rowSeats.slice(0, 3).map(renderSeatButton)}
                  <div className="text-center text-[10px] font-semibold uppercase text-slate-400" aria-hidden="true">
                    Aisle
                  </div>
                  {rowSeats.slice(3, 6).map(renderSeatButton)}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8">
            {current.seats.map(renderSeatButton)}
          </div>
        )}

        <p className="mt-4 text-xs text-slate-600">
          Berth codes: <strong>LB</strong> Lower, <strong>MB</strong> Middle, <strong>UB</strong>{" "}
          Upper, <strong>SL</strong> Side Lower, <strong>SU</strong> Side Upper,{" "}
          <strong>WS</strong> Window, <strong>MS</strong> Middle, <strong>AS</strong> Aisle.
        </p>
      </div>
    </div>
  );
}

