import { cn } from "@/lib/utils";
import type { BookingStatus, ClassAvailabilitySummary } from "@/lib/types";

export function AvailabilityBadge({
  status,
  availableSeats,
  demoWaitlistNumber,
}: {
  status: ClassAvailabilitySummary["status"];
  availableSeats: number;
  demoWaitlistNumber?: number;
}) {
  if (status === "demo_wl") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900"
        title="Waitlist means all seats are currently booked. In v1, waitlist booking is view-only."
      >
        <span aria-hidden="true">!</span> Waitlist #{demoWaitlistNumber ?? 4} (Demo)
      </span>
    );
  }
  if (status === "sold_out") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
        <span aria-hidden="true">×</span> Full
      </span>
    );
  }
  if (status === "few") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
        <span aria-hidden="true">▲</span> Few left ({availableSeats})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
      <span aria-hidden="true">✓</span> Available ({availableSeats})
    </span>
  );
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const styles: Record<BookingStatus, { cls: string; label: string }> = {
    held: {
      cls: "border-amber-300 bg-amber-50 text-amber-900",
      label: "Held (awaiting demo payment)",
    },
    confirmed: {
      cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
      label: "Confirmed (demo)",
    },
    cancelled: {
      cls: "border-slate-300 bg-slate-100 text-slate-700",
      label: "Cancelled · seats released",
    },
    expired: {
      cls: "border-orange-200 bg-orange-50 text-orange-900",
      label: "Hold expired · seats released",
    },
    failed: {
      cls: "border-red-200 bg-red-50 text-red-800",
      label: "Payment failed · seats released",
    },
  };
  const item = styles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        item.cls
      )}
    >
      {item.label}
    </span>
  );
}

