"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Printer, Search, Trash2, XCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BookingStatusBadge } from "@/components/StatusBadge";
import { bookingRepo } from "@/lib/booking-repository";
import type { Booking } from "@/lib/types";
import { cn, formatINR, formatShortDate } from "@/lib/utils";

type TabFilter = "active" | "cancelled";

export default function BookingsPage() {
  const { user, ready, syncVersion, loginDemo, notify } = useAuth();
  const [tab, setTab] = useState<TabFilter>("active");
  const [confirmCancel, setConfirmCancel] = useState<Booking | null>(null);
  const [localTick, setLocalTick] = useState(0);

  const bookings = useMemo(() => {
    void syncVersion;
    void localTick;
    if (!user) return [];
    return bookingRepo.listUserBookings(user.id);
  }, [user, syncVersion, localTick]);

  const filtered = bookings.filter((b) =>
    tab === "active" ? b.status === "held" || b.status === "confirmed" : b.status !== "held" && b.status !== "confirmed"
  );

  const handleConfirmCancel = () => {
    if (!user || !confirmCancel) return;
    const res = bookingRepo.cancelBooking({ bookingId: confirmCancel.id, userId: user.id });
    if (res.ok) {
      notify("Booking cancelled. Seats are immediately available to book again.", "success");
      setLocalTick((t) => t + 1);
    } else {
      notify(res.message, "error");
    }
    setConfirmCancel(null);
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-600">
        Loading bookings…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="card p-8">
          <h1 className="text-2xl font-bold text-slate-900">Sign in to view your bookings</h1>
          <p className="mt-2 text-sm text-slate-600">
            In this local demo, each account only sees its own bookings (mirroring Supabase Row
            Level Security).
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={loginDemo} className="btn-accent">
              Try demo reviewer account
            </button>
            <Link href="/login?next=/bookings" className="btn-primary">
              Sign in / Sign up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="text-sm text-slate-600">
            Signed in as <strong>{user.fullName}</strong> · Cancelling immediately releases seats
            for re-booking.
          </p>
        </div>
        <Link href="/" className="btn-primary">
          <Search className="h-4 w-4" aria-hidden="true" />
          New search
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("active")}
          className={cn(
            "min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors",
            tab === "active"
              ? "bg-primary text-white"
              : "bg-white text-slate-700 hover:bg-slate-100"
          )}
        >
          Active ({bookings.filter((b) => b.status === "held" || b.status === "confirmed").length})
        </button>
        <button
          type="button"
          onClick={() => setTab("cancelled")}
          className={cn(
            "min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors",
            tab === "cancelled"
              ? "bg-primary text-white"
              : "bg-white text-slate-700 hover:bg-slate-100"
          )}
        >
          Cancelled &amp; Expired (
          {bookings.filter((b) => b.status !== "held" && b.status !== "confirmed").length})
        </button>
      </div>

      {/* Bookings list */}
      <div className="mt-5 space-y-4">
        {filtered.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-base font-bold text-slate-900">
              {tab === "active" ? "No active bookings yet" : "No cancelled or expired bookings"}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Search a sample route to hold and confirm a demo ticket.
            </p>
            {tab === "active" && (
              <Link href="/" className="btn-primary mt-5">
                Search trains
              </Link>
            )}
          </div>
        ) : (
          filtered.map((bk) => (
            <article key={bk.id} className="card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <BookingStatusBadge status={bk.status} />
                    {bk.pnr && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                        PNR: {bk.pnr}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-slate-900">
                    {bk.trainNumber} · {bk.trainName}
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
                    <span>
                      <strong>{bk.departureTime}</strong> {bk.fromStationCode}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      <strong>{bk.arrivalTime}</strong> {bk.toStationCode}
                    </span>
                    <span className="text-slate-500">
                      · {formatShortDate(bk.serviceDate)} · {bk.classCode}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Seats: <strong>{bk.seatLabels.join(", ")}</strong>
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-xs text-slate-500">Demo fare</p>
                  <p className="text-xl font-bold text-primary">{formatINR(bk.totalFare)}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                {bk.status === "confirmed" && bk.pnr && (
                  <Link href={`/ticket/${bk.pnr}`} className="btn-primary">
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    View / Print ticket
                  </Link>
                )}

                {bk.status === "held" && (
                  <Link href={`/book/${bk.id}`} className="btn-primary">
                    Resume checkout
                  </Link>
                )}

                {(bk.status === "held" || bk.status === "confirmed") && (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(bk)}
                    className="btn-secondary text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Cancel booking
                  </button>
                )}

                {(bk.status === "cancelled" || bk.status === "expired" || bk.status === "failed") && (
                  <Link
                    href={`/trains/${bk.trainId}?from=${bk.fromStationCode}&to=${bk.toStationCode}&date=${bk.serviceDate}&class=${bk.classCode}&quota=${bk.quota}`}
                    className="btn-secondary"
                  >
                    Book again
                  </Link>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      {/* Cancel confirmation dialog */}
      {confirmCancel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="cancel-dialog-title" className="text-lg font-bold text-slate-900">
              Cancel this demo booking?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This is an all-or-nothing cancellation for{" "}
              <strong>
                {confirmCancel.trainNumber} {confirmCancel.trainName}
              </strong>{" "}
              ({confirmCancel.seatLabels.join(", ")}). The seats will be immediately released so
              anyone can book them again.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancel(null)}
                className="btn-secondary"
              >
                Keep booking
              </button>
              <button type="button" onClick={handleConfirmCancel} className="btn-danger">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Yes, cancel &amp; release seats
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

