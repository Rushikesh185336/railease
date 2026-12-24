"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  ShieldAlert,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { HoldTimer } from "@/components/HoldTimer";
import { StepProgress } from "@/components/StepProgress";
import { bookingRepo } from "@/lib/booking-repository";
import type { BerthPref, Booking, Gender, PassengerDraft, SavedPassenger } from "@/lib/types";
import { formatINR, formatShortDate, getQuotaLabel } from "@/lib/utils";

type CheckoutStage = "passengers" | "payment";

function makeEmptyDraft(): PassengerDraft {
  return { fullName: "", age: "", gender: "F", berthPref: "NP" };
}

export default function CheckoutPage() {
  const params = useParams<{ bookingId: string }>();
  const router = useRouter();
  const { user, ready, notify } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loadError, setLoadError] = useState("");
  const [stage, setStage] = useState<CheckoutStage>("passengers");
  const [drafts, setDrafts] = useState<PassengerDraft[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<number, { fullName?: string; age?: string }>>({});
  const [savedList, setSavedList] = useState<SavedPassenger[]>([]);
  const [expired, setExpired] = useState(false);
  const [payError, setPayError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setLoadError("Please sign in to access this held booking.");
      return;
    }
    const res = bookingRepo.getBooking(params.bookingId, user.id);
    if (!res.ok) {
      setLoadError(res.message);
      return;
    }
    const bk = res.data;
    if (bk.status === "confirmed" && bk.pnr) {
      router.replace(`/ticket/${bk.pnr}`);
      return;
    }
    setBooking(bk);
    setExpired(bk.status === "expired");
    setSavedList(bookingRepo.listSavedPassengers(user.id));

    // Hydrate drafts from sessionStorage so form data ALWAYS survives errors & hold expiry
    const persisted = bookingRepo.loadPassengerDrafts();
    setDrafts(
      Array.from({ length: bk.seatCount }, (_, idx) => persisted?.[idx] || makeEmptyDraft())
    );
  }, [ready, user, params.bookingId, router]);

  useEffect(() => {
    if (drafts.length > 0) {
      bookingRepo.savePassengerDrafts(drafts);
    }
  }, [drafts]);

  const handleExpire = useCallback(() => {
    setExpired(true);
    if (user && booking && booking.status === "held") {
      bookingRepo.releaseHeldBooking({
        bookingId: booking.id,
        userId: user.id,
        reason: "expired",
      });
    }
  }, [user, booking]);

  const updateDraft = (idx: number, patch: Partial<PassengerDraft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
    setFieldErrors((prev) => ({
      ...prev,
      [idx]: {
        ...prev[idx],
        ...(patch.fullName !== undefined ? { fullName: undefined } : {}),
        ...(patch.age !== undefined ? { age: undefined } : {}),
      },
    }));
  };

  const applySavedPassenger = (sp: SavedPassenger) => {
    // Fill first empty slot; otherwise fill last slot
    let targetIdx = drafts.findIndex((d) => d.fullName.trim() === "");
    if (targetIdx === -1) targetIdx = drafts.length - 1;
    updateDraft(targetIdx, {
      fullName: sp.fullName,
      age: String(sp.age),
      gender: sp.gender,
      berthPref: sp.berthPref,
    });
    notify(`Added ${sp.fullName} to Passenger ${targetIdx + 1}.`, "info");
  };

  const saveForLater = (idx: number) => {
    if (!user) return;
    const d = drafts[idx];
    const ageNum = Number(d.age);
    if (d.fullName.trim().length < 2 || !Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      setFieldErrors((prev) => ({
        ...prev,
        [idx]: {
          fullName: d.fullName.trim().length < 2 ? "Enter at least 2 characters before saving." : undefined,
          age:
            !Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120
              ? "Enter an age between 1 and 120."
              : undefined,
        },
      }));
      return;
    }
    const created = bookingRepo.addSavedPassenger(user.id, {
      fullName: d.fullName,
      age: ageNum,
      gender: d.gender,
      berthPref: d.berthPref,
    });
    setSavedList((prev) => [...prev, created]);
    notify(`Saved ${created.fullName} for one-tap reuse.`, "success");
  };

  const validateAndContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<number, { fullName?: string; age?: string }> = {};
    let valid = true;

    drafts.forEach((d, idx) => {
      const nameErr =
        d.fullName.trim().length < 2
          ? "Enter a name (at least 2 letters). Made-up names only."
          : undefined;
      const ageNum = Number(d.age);
      const ageErr =
        !d.age || !Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120
          ? "Enter a whole-number age between 1 and 120."
          : undefined;
      if (nameErr || ageErr) {
        errs[idx] = { fullName: nameErr, age: ageErr };
        valid = false;
      }
    });

    setFieldErrors(errs);
    if (!valid) {
      notify("Please fix the highlighted passenger fields. Your entries are kept.", "error");
      return;
    }
    setStage("payment");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDemoPaySuccess = () => {
    if (!user || !booking || busy) return;
    setBusy(true);
    setPayError("");
    const res = bookingRepo.confirmBooking({
      bookingId: booking.id,
      userId: user.id,
      passengers: drafts,
    });
    setBusy(false);

    if (!res.ok) {
      if (res.error === "HOLD_EXPIRED") setExpired(true);
      setPayError(res.message);
      return;
    }
    bookingRepo.clearPassengerDrafts();
    notify(`Demo ticket confirmed! PNR: ${res.data.pnr}`, "success");
    router.push(`/ticket/${res.data.pnr}`);
  };

  const handleDemoPayFailure = () => {
    if (!user || !booking || busy) return;
    setBusy(true);
    bookingRepo.releaseHeldBooking({
      bookingId: booking.id,
      userId: user.id,
      reason: "failed",
    });
    setBusy(false);
    setPayError(
      "Simulated payment failed. Your held seats were released so others can book them—and your passenger details remain saved if you want to pick seats again."
    );
    setBooking((curr) => (curr ? { ...curr, status: "failed", holdExpiresAt: null } : curr));
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="card p-8">
          <h1 className="text-xl font-bold text-slate-900">Cannot open checkout</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/login" className="btn-primary">
              Sign in
            </Link>
            <Link href="/" className="btn-secondary">
              Back to search
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-600">
        Loading your seat hold…
      </div>
    );
  }

  const rePickUrl = `/trains/${booking.trainId}?from=${booking.fromStationCode}&to=${booking.toStationCode}&date=${booking.serviceDate}&class=${booking.classCode}&quota=${booking.quota}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <StepProgress currentStep={stage === "passengers" ? 4 : 5} />

      {/* Expired / Failed banner */}
      {(expired || booking.status === "failed" || booking.status === "cancelled") && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold">
                {booking.status === "failed"
                  ? "Demo payment failed — seats released"
                  : booking.status === "cancelled"
                  ? "This booking was cancelled"
                  : "Your 10-minute seat hold expired"}
              </h2>
              <p className="mt-1 text-sm">
                {payError ||
                  "We released those seats so other travellers can book them. Your passenger names are safely saved for your next attempt."}
              </p>
              <Link href={rePickUrl} className="btn-primary mt-4">
                Pick seats again (keeps passenger names)
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Live Countdown Timer */}
      {!expired && booking.status === "held" && booking.holdExpiresAt && (
        <div className="mb-6">
          <HoldTimer holdExpiresAt={booking.holdExpiresAt} onExpire={handleExpire} />
        </div>
      )}

      {/* Journey Summary */}
      <div className="card mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {booking.trainNumber} · {booking.trainName}
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              {booking.fromStationCode} ({booking.departureTime}) → {booking.toStationCode} (
              {booking.arrivalTime})
            </h1>
            <p className="text-xs text-slate-600">
              {formatShortDate(booking.serviceDate)} · {booking.classCode} ·{" "}
              {getQuotaLabel(booking.quota)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-600">Held seats: {booking.seatLabels.join(", ")}</p>
            <p className="text-2xl font-bold text-primary">{formatINR(booking.totalFare)}</p>
          </div>
        </div>
      </div>

      {/* Stage 4: Passengers */}
      {stage === "passengers" && booking.status === "held" && !expired && (
        <div className="space-y-6">
          {/* Saved passengers one-tap add */}
          {savedList.length > 0 && (
            <section className="rounded-2xl border border-primary-muted bg-primary-light/60 p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-primary">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Saved demo passengers (tap to add)
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {savedList.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => applySavedPassenger(sp)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-primary/30 bg-white px-3 text-xs font-semibold text-slate-900 hover:border-primary hover:bg-primary-light"
                  >
                    <span>+ {sp.fullName}</span>
                    <span className="text-slate-500">
                      {sp.age}, {sp.gender}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <form onSubmit={validateAndContinue} className="space-y-4" noValidate>
            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                Use <strong>made-up passenger names only</strong>. RailEase never asks for Aadhaar,
                PAN, or ID numbers.
              </span>
            </div>

            {drafts.map((draft, idx) => (
              <div key={booking.seatIds[idx]} className="card p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Passenger {idx + 1} ·{" "}
                    <span className="rounded bg-primary-light px-2 py-0.5 text-xs text-primary">
                      {booking.seatLabels[idx]}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => saveForLater(idx)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Save for later
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`p-name-${idx}`}
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Full name
                    </label>
                    <input
                      id={`p-name-${idx}`}
                      type="text"
                      value={draft.fullName}
                      onChange={(e) => updateDraft(idx, { fullName: e.target.value })}
                      placeholder="e.g. Rohan Patil"
                      aria-invalid={Boolean(fieldErrors[idx]?.fullName)}
                      className="input-field"
                    />
                    {fieldErrors[idx]?.fullName && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {fieldErrors[idx].fullName}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`p-age-${idx}`}
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Age
                    </label>
                    <input
                      id={`p-age-${idx}`}
                      type="number"
                      min={1}
                      max={120}
                      value={draft.age}
                      onChange={(e) => updateDraft(idx, { age: e.target.value })}
                      placeholder="28"
                      aria-invalid={Boolean(fieldErrors[idx]?.age)}
                      className="input-field"
                    />
                    {fieldErrors[idx]?.age && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {fieldErrors[idx].age}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`p-gender-${idx}`}
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Gender
                    </label>
                    <select
                      id={`p-gender-${idx}`}
                      value={draft.gender}
                      onChange={(e) => updateDraft(idx, { gender: e.target.value as Gender })}
                      className="input-field"
                    >
                      <option value="F">Female</option>
                      <option value="M">Male</option>
                      <option value="O">Other</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor={`p-pref-${idx}`}
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Berth preference
                    </label>
                    <select
                      id={`p-pref-${idx}`}
                      value={draft.berthPref}
                      onChange={(e) => updateDraft(idx, { berthPref: e.target.value as BerthPref })}
                      className="input-field"
                    >
                      <option value="NP">No preference</option>
                      <option value="LB">Lower (LB)</option>
                      <option value="MB">Middle (MB)</option>
                      <option value="UB">Upper (UB)</option>
                      <option value="SL">Side Lower (SL)</option>
                      <option value="SU">Side Upper (SU)</option>
                      <option value="WS">Window (WS)</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Link href={rePickUrl} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Change seats
              </Link>
              <button type="submit" className="btn-primary sm:min-w-[220px]">
                Continue to demo payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stage 5: Demo Payment (NO CARD FIELDS) */}
      {stage === "payment" && booking.status === "held" && !expired && (
        <div className="card space-y-5 p-6">
          <div>
            <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
              TEST MODE · NO REAL MONEY
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900">Simulated demo payment</h2>
            <p className="mt-1 text-sm text-slate-600">
              For your safety, there are <strong>no card, UPI, or banking fields</strong>. Choose an
              outcome below to test either PNR confirmation or seat release on failure.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="font-bold text-slate-900">Order summary</p>
            <ul className="mt-2 space-y-1 text-slate-700">
              {drafts.map((d, idx) => (
                <li key={idx} className="flex justify-between gap-2">
                  <span>
                    {d.fullName} ({d.age}, {d.gender}) — {booking.seatLabels[idx]}
                  </span>
                  <span className="font-medium">{formatINR(booking.farePerSeat)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <span>Demo total (not charged)</span>
              <span className="text-primary">{formatINR(booking.totalFare)}</span>
            </div>
          </div>

          {payError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {payError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleDemoPaySuccess}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {busy ? "Confirming…" : `Demo Pay Success (${formatINR(booking.totalFare)})`}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDemoPayFailure}
              className="btn-danger"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Simulate Payment Failure
            </button>
          </div>

          <button
            type="button"
            onClick={() => setStage("passengers")}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to passenger details
          </button>
        </div>
      )}
    </div>
  );
}
