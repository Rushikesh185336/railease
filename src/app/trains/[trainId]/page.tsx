"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { useAuth } from "@/components/AuthProvider";
import { CoachMap } from "@/components/CoachMap";
import { StepProgress } from "@/components/StepProgress";
import { bookingRepo } from "@/lib/booking-repository";
import { CLASS_ORDER, computeFarePerSeat, FARE_RULES, TRAIN_MAP } from "@/lib/seed-data";
import type { ClassCode, QuotaCode, User } from "@/lib/types";
import {
  addDays,
  cn,
  computeDurationMinutes,
  formatDuration,
  formatINR,
  formatShortDate,
  getQuotaLabel,
  getTodayIST,
} from "@/lib/utils";

function SeatSelectionInner() {
  const params = useParams<{ trainId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, syncVersion, notify } = useAuth();

  const train = TRAIN_MAP[params.trainId];
  const from = (searchParams.get("from") || train?.stops[0]?.stationCode || "PUNE").toUpperCase();
  const to = (
    searchParams.get("to") ||
    train?.stops[train.stops.length - 1]?.stationCode ||
    "CSTM"
  ).toUpperCase();
  const date = searchParams.get("date") || addDays(getTodayIST(), 2);
  const quota = ((searchParams.get("quota") || "GN").toUpperCase() === "SS"
    ? "SS"
    : "GN") as QuotaCode;

  const availableClasses = useMemo(() => {
    if (!train) return [];
    const set = new Set<ClassCode>(train.coachTemplates.map((t) => t.classCode));
    return CLASS_ORDER.filter((c) => set.has(c));
  }, [train]);

  const initialClass = (searchParams.get("class") || availableClasses[0] || "CC").toUpperCase() as ClassCode;
  const [selectedClass, setSelectedClass] = useState<ClassCode>(
    availableClasses.includes(initialClass) ? initialClass : availableClasses[0] || "CC"
  );
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [holdError, setHoldError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Restore any guest selection draft matching this train/date/route/class
  useEffect(() => {
    const draft = bookingRepo.loadSelectionDraft();
    if (
      draft &&
      draft.trainId === params.trainId &&
      draft.serviceDate === date &&
      draft.fromCode === from &&
      draft.toCode === to &&
      draft.classCode === selectedClass &&
      draft.seatIds.length > 0
    ) {
      setSelectedSeatIds(draft.seatIds);
    }
  }, [params.trainId, date, from, to, selectedClass]);

  const coachViews = useMemo(() => {
    void syncVersion;
    if (!train) return [];
    return bookingRepo.getCoachViews({
      trainId: train.id,
      classCode: selectedClass,
      fromCode: from,
      toCode: to,
      serviceDate: date,
      currentUserId: user?.id,
    });
  }, [train, selectedClass, from, to, date, user?.id, syncVersion]);

  // If another tab just grabbed one of our selected seats, deselect it & warn
  useEffect(() => {
    if (selectedSeatIds.length === 0) return;
    const seatState = new Map<string, string>();
    for (const cv of coachViews) {
      for (const s of cv.seats) seatState.set(s.seat.id, s.state);
    }
    const stillFree = selectedSeatIds.filter((id) => seatState.get(id) === "available");
    if (stillFree.length !== selectedSeatIds.length) {
      setSelectedSeatIds(stillFree);
      setHoldError(
        "One of your selected seats was just held or booked in another tab. Please pick another seat."
      );
    }
  }, [coachViews, selectedSeatIds]);

  if (!train) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Sample train not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          This train ID isn’t in our sample dataset. Return to search to pick a train.
        </p>
        <Link href="/" className="btn-primary mt-5">
          Back to search
        </Link>
      </div>
    );
  }

  const fromStop = train.stops.find((s) => s.stationCode === from);
  const toStop = train.stops.find((s) => s.stationCode === to);

  if (!fromStop || !toStop || fromStop.stopOrder >= toStop.stopOrder || !fromStop.departureTime || !toStop.arrivalTime) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Invalid station segment</h1>
        <p className="mt-2 text-sm text-slate-600">
          This train doesn’t serve {from} → {to} in that direction.
        </p>
        <Link href="/" className="btn-primary mt-5">
          Back to search
        </Link>
      </div>
    );
  }

  const distanceKm = Math.max(1, toStop.distanceKm - fromStop.distanceKm);
  const durationMinutes = computeDurationMinutes(
    fromStop.departureTime,
    fromStop.dayOffset,
    toStop.arrivalTime,
    toStop.dayOffset
  );
  const arrivalDate = addDays(date, toStop.dayOffset - fromStop.dayOffset);
  const farePerSeat = computeFarePerSeat(selectedClass, distanceKm, quota);
  const totalFare = farePerSeat * selectedSeatIds.length;

  const seatLabelLookup = new Map<string, string>();
  for (const cv of coachViews) {
    for (const s of cv.seats) {
      seatLabelLookup.set(s.seat.id, `${s.seat.coachCode}-${s.seat.seatNumber} (${s.seat.berthType})`);
    }
  }

  const toggleSeat = (seatId: string) => {
    setHoldError("");
    setSelectedSeatIds((prev) => {
      if (prev.includes(seatId)) return prev.filter((id) => id !== seatId);
      if (prev.length >= 6) return prev;
      return [...prev, seatId];
    });
  };

  const executeHold = (actingUser: User) => {
    setSubmitting(true);
    setHoldError("");
    const res = bookingRepo.createSeatHold({
      userId: actingUser.id,
      trainId: train.id,
      serviceDate: date,
      fromCode: from,
      toCode: to,
      classCode: selectedClass,
      quota,
      seatIds: selectedSeatIds,
    });
    setSubmitting(false);

    if (!res.ok) {
      setHoldError(res.message);
      return;
    }

    bookingRepo.saveSelectionDraft(null);
    notify(`Held ${res.data.seatCount} seat(s) for 10 minutes.`, "success");
    router.push(`/book/${res.data.id}`);
  };

  const handleHoldClick = () => {
    if (selectedSeatIds.length === 0) {
      setHoldError("Pick at least 1 seat from the coach map to continue.");
      return;
    }
    bookingRepo.saveSelectionDraft({
      trainId: train.id,
      serviceDate: date,
      fromCode: from,
      toCode: to,
      classCode: selectedClass,
      quota,
      seatIds: selectedSeatIds,
    });

    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    executeHold(user);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-32 sm:px-6 md:pb-12">
      <StepProgress currentStep={2} />

      <Link
        href={`/trains?from=${from}&to=${to}&date=${date}&class=ALL&quota=${quota}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to trains
      </Link>

      {/* Train summary header */}
      <div className="card mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                {train.trainNumber}
              </span>
              <h1 className="text-xl font-bold text-slate-900">{train.name}</h1>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span>
                <strong>{fromStop.departureTime}</strong> {from} ({formatShortDate(date)})
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                <strong>{toStop.arrivalTime}</strong> {to} ({formatShortDate(arrivalDate)})
              </span>
              <span>· {formatDuration(durationMinutes)}</span>
              <span>· {getQuotaLabel(quota)}</span>
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sample fare / seat
            </p>
            <p className="text-2xl font-bold text-primary">{formatINR(farePerSeat)}</p>
          </div>
        </div>

        {/* Class switcher */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {availableClasses.map((code) => {
            const clsFare = computeFarePerSeat(code, distanceKm, quota);
            const active = code === selectedClass;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setSelectedClass(code);
                  setSelectedSeatIds([]);
                  setHoldError("");
                }}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary-light text-primary"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                <span>
                  {code} · {FARE_RULES[code].className}
                </span>
                <span className="font-bold">{formatINR(clsFare)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main layout: Coach Map + Desktop Sticky Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h2 className="mb-3 text-lg font-bold text-slate-900">
            Pick up to 6 seats ({selectedSeatIds.length}/6 selected)
          </h2>
          <CoachMap
            coaches={coachViews}
            selectedSeatIds={selectedSeatIds}
            onToggleSeat={toggleSeat}
            farePerSeat={farePerSeat}
          />
        </div>

        <aside className="hidden lg:col-span-4 lg:block">
          <div className="card sticky top-24 p-5">
            <h2 className="text-base font-bold text-slate-900">Your selection</h2>
            <p className="mt-1 text-xs text-slate-600">
              {selectedClass} · {FARE_RULES[selectedClass].className}
            </p>

            {selectedSeatIds.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                Select one or more available seats on the coach map to hold them for 10 minutes.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {selectedSeatIds.map((id) => (
                    <span
                      key={id}
                      className="rounded-lg bg-primary-light px-2.5 py-1 text-xs font-bold text-primary"
                    >
                      {seatLabelLookup.get(id) || id}
                    </span>
                  ))}
                </div>

                <div className="border-t border-slate-200 pt-3 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {selectedSeatIds.length} × {formatINR(farePerSeat)}
                    </span>
                    <span className="font-semibold text-slate-900">{formatINR(totalFare)}</span>
                  </div>
                  <div className="mt-2 flex justify-between text-base font-bold text-slate-900">
                    <span>Demo total</span>
                    <span className="text-primary">{formatINR(totalFare)}</span>
                  </div>
                </div>
              </div>
            )}

            {holdError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {holdError}
              </p>
            )}

            <button
              type="button"
              disabled={submitting || selectedSeatIds.length === 0}
              onClick={handleHoldClick}
              className="btn-primary mt-5 w-full"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {submitting ? "Holding seats…" : "Hold seats for 10 min"}
            </button>

            <p className="mt-3 text-center text-xs text-slate-500">
              {user
                ? `Signed in as ${user.fullName}.`
                : "No sign-in needed to browse. We'll ask when holding."}
            </p>
          </div>
        </aside>
      </div>

      {/* Mobile sticky bottom checkout bar */}
      <div className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] lg:hidden">
        {holdError && (
          <p role="alert" className="mb-2 text-xs font-semibold text-red-700">
            {holdError}
          </p>
        )}
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-600">
              {selectedSeatIds.length} seat{selectedSeatIds.length === 1 ? "" : "s"} selected
            </p>
            <p className="text-lg font-bold text-primary">{formatINR(totalFare)}</p>
          </div>
          <button
            type="button"
            disabled={submitting || selectedSeatIds.length === 0}
            onClick={handleHoldClick}
            className="btn-primary shrink-0"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Holding…" : "Hold & continue"}
          </button>
        </div>
      </div>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(signedInUser) => {
          setAuthModalOpen(false);
          executeHold(signedInUser);
        }}
      />
    </div>
  );
}

export default function TrainSeatSelectionPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-600">
          Loading coach map…
        </div>
      }
    >
      <SeatSelectionInner />
    </Suspense>
  );
}

