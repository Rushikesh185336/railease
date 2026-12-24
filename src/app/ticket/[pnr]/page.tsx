"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Printer, QrCode, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Logo } from "@/components/Logo";
import { BookingStatusBadge } from "@/components/StatusBadge";
import { StepProgress } from "@/components/StepProgress";
import { bookingRepo } from "@/lib/booking-repository";
import type { Booking, PnrStatusResult } from "@/lib/types";
import {
  DISCLAIMER_TEXT,
  formatDuration,
  formatFullDate,
  formatINR,
  getBerthLabel,
  getClassName,
  getQuotaLabel,
} from "@/lib/utils";

export default function TicketPage() {
  const params = useParams<{ pnr: string }>();
  const { user, ready } = useAuth();
  const [fullBooking, setFullBooking] = useState<Booking | null>(null);
  const [publicSummary, setPublicSummary] = useState<PnrStatusResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const pnr = decodeURIComponent(params.pnr || "").toUpperCase();
    if (user) {
      const own = bookingRepo.getBookingByPnrForUser(pnr, user.id);
      if (own) {
        setFullBooking(own);
        return;
      }
    }
    const pub = bookingRepo.getPnrStatus(pnr);
    if (pub.ok) {
      setPublicSummary(pub.data);
    } else {
      setNotFound(true);
    }
  }, [ready, user, params.pnr]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="card p-8">
          <h1 className="text-xl font-bold text-slate-900">Demo ticket not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            No demo booking matches PNR <strong>{params.pnr}</strong> in this browser.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/bookings" className="btn-secondary">
              My Bookings
            </Link>
            <Link href="/" className="btn-primary">
              Search trains
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!fullBooking && !publicSummary) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-slate-600">
        Loading demo ticket…
      </div>
    );
  }

  const pnr = fullBooking?.pnr || publicSummary!.pnr;
  const status = fullBooking?.status || publicSummary!.status;
  const trainNumber = fullBooking?.trainNumber || publicSummary!.trainNumber;
  const trainName = fullBooking?.trainName || publicSummary!.trainName;
  const fromCode = fullBooking?.fromStationCode || publicSummary!.fromStationCode;
  const toCode = fullBooking?.toStationCode || publicSummary!.toStationCode;
  const depTime = fullBooking?.departureTime || publicSummary!.departureTime;
  const arrTime = fullBooking?.arrivalTime || publicSummary!.arrivalTime;
  const serviceDate = fullBooking?.serviceDate || publicSummary!.serviceDate;
  const arrivalDate = fullBooking?.arrivalDate || publicSummary!.arrivalDate;
  const classCode = fullBooking?.classCode || publicSummary!.classCode;
  const quota = fullBooking?.quota || publicSummary!.quota;
  const totalFare = fullBooking?.totalFare ?? publicSummary!.totalFare;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <StepProgress currentStep={5} />

      {status === "confirmed" && (
        <div className="no-print mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p className="text-sm font-semibold">
            Demo booking confirmed! Save or print this ticket below (no real travel value).
          </p>
        </div>
      )}

      {/* Printable Ticket Card */}
      <article className="print-ticket overflow-hidden rounded-2xl border-2 border-primary bg-white shadow-md">
        <div className="flex flex-col gap-3 bg-primary px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Logo className="h-9 w-9 shrink-0 rounded-lg bg-white/10" />
            <div>
              <p className="text-base font-bold leading-tight">RailEase Demo E-Ticket</p>
              <p className="text-xs text-primary-muted">SAMPLE ONLY · NOT VALID FOR TRAVEL</p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-muted">
              Demo PNR
            </p>
            <p className="font-mono text-2xl font-bold tracking-wider">{pnr}</p>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {/* Status + Train */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Train {trainNumber}
              </p>
              <h1 className="text-xl font-bold text-slate-900">{trainName}</h1>
            </div>
            <BookingStatusBadge status={status} />
          </div>

          {/* Journey Timeline */}
          <div className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3 sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Departure</p>
              <p className="text-2xl font-bold text-slate-900">{depTime}</p>
              <p className="text-sm font-semibold text-primary">
                {bookingRepo.getStation(fromCode)?.city || fromCode} ({fromCode})
              </p>
              <p className="text-xs text-slate-600">{formatFullDate(serviceDate)}</p>
            </div>

            <div className="flex flex-col items-start sm:items-center">
              <div className="flex items-center gap-2 text-slate-500">
                <span className="h-px w-8 bg-slate-300" aria-hidden="true" />
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                <span className="h-px w-8 bg-slate-300" aria-hidden="true" />
              </div>
              {fullBooking && (
                <p className="mt-1 text-xs font-semibold text-slate-600">
                  {formatDuration(fullBooking.durationMinutes)} · {Math.round(fullBooking.distanceKm)} km
                </p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">
                {classCode} ({getClassName(classCode)})
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase text-slate-500">Arrival</p>
              <p className="text-2xl font-bold text-slate-900">{arrTime}</p>
              <p className="text-sm font-semibold text-primary">
                {bookingRepo.getStation(toCode)?.city || toCode} ({toCode})
              </p>
              <p className="text-xs text-slate-600">{formatFullDate(arrivalDate)}</p>
            </div>
          </div>

          {/* Passengers table (shown only to booking owner; non-PII summary otherwise) */}
          {fullBooking ? (
            <div>
              <h2 className="mb-2.5 text-sm font-bold text-slate-900">
                Passengers ({fullBooking.passengers.length})
              </h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Age / Gender</th>
                      <th className="px-4 py-2.5">Coach &amp; Seat</th>
                      <th className="px-4 py-2.5">Berth</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {fullBooking.passengers.map((p, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{p.fullName}</td>
                        <td className="px-4 py-3 text-slate-700">
                          {p.age} · {p.gender}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-primary">
                          {p.coachCode}-{p.seatNumber}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {getBerthLabel(p.berthType)} ({p.berthType})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">
                Seats ({publicSummary!.seatCount}): {publicSummary!.seats.join(", ")}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Passenger names are hidden on public PNR view. Sign in as the booking owner to view
                full passenger details.
              </p>
            </div>
          )}

          {/* Fare + Demo QR */}
          <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-sm">
              <p className="text-slate-600">
                Quota: <strong className="text-slate-900">{getQuotaLabel(quota)}</strong>
              </p>
              <p className="text-slate-600">
                Demo total paid (not real):{" "}
                <strong className="text-lg text-primary">{formatINR(totalFare)}</strong>
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2">
              <QrCode className="h-12 w-12 text-slate-700" aria-hidden="true" />
              <div className="text-[11px] leading-tight text-slate-600">
                <p className="font-bold text-slate-800">DEMO QR PLACEHOLDER</p>
                <p>Not scannable for travel</p>
              </div>
            </div>
          </div>

          {/* Watermark disclaimer ALWAYS printed on PDF */}
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-950">
            {DISCLAIMER_TEXT}
          </div>
        </div>
      </article>

      {/* Actions */}
      <div className="no-print mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => window.print()} className="btn-primary">
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save as PDF
        </button>
        <Link href="/bookings" className="btn-secondary">
          My Bookings
        </Link>
        <Link href="/" className="btn-secondary">
          <Search className="h-4 w-4" aria-hidden="true" />
          Book another demo trip
        </Link>
      </div>
    </div>
  );
}

