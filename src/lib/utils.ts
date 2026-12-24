import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { BerthType, ClassCode, QuotaCode } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

/** Parse "HH:MM" into minutes since midnight */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Calculate total journey minutes taking overnight dayOffset into account */
export function computeDurationMinutes(
  depTime: string,
  depDayOffset: number,
  arrTime: string,
  arrDayOffset: number
): number {
  const start = depDayOffset * 1440 + timeToMinutes(depTime);
  const end = arrDayOffset * 1440 + timeToMinutes(arrTime);
  return Math.max(0, end - start);
}

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/** Returns today's date in YYYY-MM-DD using Asia/Kolkata (IST) */
export function getTodayIST(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

/** Add days to a YYYY-MM-DD date string safely in UTC */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Human-friendly short date like "Thu, 24 Dec" */
export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

/** Human-friendly full date like "Thu, 24 Dec 2026" */
export function formatFullDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Half-open range overlap test matching Postgres `int4range(a1, a2, '[)') && int4range(b1, b2, '[)')`.
 * [1, 4) and [4, 7) do NOT overlap because 4 is exclusive on the first range.
 */
export function halfOpenRangesOverlap(
  aFrom: number,
  aTo: number,
  bFrom: number,
  bTo: number
): boolean {
  return aFrom < bTo && bFrom < aTo;
}

export function getBerthLabel(type: BerthType): string {
  switch (type) {
    case "LB":
      return "Lower";
    case "MB":
      return "Middle";
    case "UB":
      return "Upper";
    case "SL":
      return "Side Lower";
    case "SU":
      return "Side Upper";
    case "WS":
      return "Window";
    case "MS":
      return "Middle";
    case "AS":
      return "Aisle";
  }
}

export function getClassName(code: ClassCode): string {
  switch (code) {
    case "2S":
      return "Second Sitting";
    case "CC":
      return "AC Chair Car";
    case "SL":
      return "Sleeper";
    case "3A":
      return "AC 3 Tier";
    case "2A":
      return "AC 2 Tier";
    case "1A":
      return "AC First Class";
  }
}

export function getQuotaLabel(code: QuotaCode): string {
  return code === "SS" ? "Senior Citizen (Demo −20%)" : "General";
}

export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
}

export function generateDemoPnr(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "RE";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function formatCountdown(remainingMs: number): string {
  const clamped = Math.max(0, Math.floor(remainingMs / 1000));
  const mm = String(Math.floor(clamped / 60)).padStart(2, "0");
  const ss = String(clamped % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export const DISCLAIMER_TEXT =
  "Unofficial concept. Not affiliated with IRCTC. No real tickets.";

export const DEMO_USER_EMAIL = "demo@railease.app";
export const DEMO_USER_PASS = "railease123";
export const DEMO_SAMPLE_PNR = "RE48K2M7Q9";

