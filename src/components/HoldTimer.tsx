"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { cn, formatCountdown } from "@/lib/utils";

interface HoldTimerProps {
  holdExpiresAt: string;
  onExpire: () => void;
}

export function HoldTimer({ holdExpiresAt, onExpire }: HoldTimerProps) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, new Date(holdExpiresAt).getTime() - Date.now())
  );
  const expiredRef = useRef(false);

  useEffect(() => {
    expiredRef.current = false;
    const target = new Date(holdExpiresAt).getTime();

    const tick = (): boolean => {
      const left = Math.max(0, target - Date.now());
      setRemainingMs(left);
      if (left <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpire();
        return true;
      }
      return left <= 0;
    };

    if (tick()) return;
    const timer = window.setInterval(() => {
      if (tick()) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [holdExpiresAt, onExpire]);

  const urgent = remainingMs <= 2 * 60 * 1000;

  return (
    <div
      role="timer"
      aria-live="polite"
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold",
        urgent
          ? "border-amber-400 bg-amber-50 text-amber-950"
          : "border-primary-muted bg-primary-light text-primary"
      )}
    >
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {urgent
            ? "Hurry — your held seats expire soon"
            : "Your selected seats are reserved for you"}
        </span>
      </div>
      <span className="rounded-md bg-white px-2.5 py-1 font-mono text-base font-bold shadow-sm">
        {formatCountdown(remainingMs)}
      </span>
    </div>
  );
}
