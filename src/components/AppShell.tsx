"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Search, Ticket, User as UserIcon, X } from "lucide-react";
import { DISCLAIMER_TEXT } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useAuth } from "./AuthProvider";
import { Logo } from "./Logo";

const NAV_LINKS = [
  { href: "/", label: "Search", icon: Search },
  { href: "/pnr", label: "PNR Status", icon: Ticket },
  { href: "/bookings", label: "My Bookings", icon: UserIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, ready } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Persistent Unofficial Notice — visible on EVERY page AND on print */}
      <div
        role="note"
        aria-label="Unofficial concept disclaimer"
        className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-950"
      >
        {DISCLAIMER_TEXT}
      </div>

      {/* Main Header */}
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 rounded-lg py-1">
            <Logo className="h-9 w-9 shrink-0" />
            <div className="leading-tight">
              <span className="block text-lg font-bold tracking-tight text-primary">
                RailEase
              </span>
              <span className="block text-[11px] font-medium text-slate-600">
                Sample booking demo
              </span>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-2 md:flex">
            {NAV_LINKS.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors",
                    active
                      ? "bg-primary-light text-primary"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}

            <div className="ml-2 h-6 w-px bg-slate-200" aria-hidden="true" />

            {ready && user ? (
              <div className="ml-2 flex items-center gap-2">
                <span className="max-w-[160px] truncate text-sm font-medium text-slate-700">
                  {user.fullName}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <Link href="/login" className="btn-primary ml-2">
                Sign in
              </Link>
            )}
          </nav>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-100 md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu drawer */}
        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      "flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-semibold",
                      active ? "bg-primary-light text-primary" : "text-slate-800 hover:bg-slate-100"
                    )}
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}

              {ready && user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                  className="mt-2 flex min-h-[44px] items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out ({user.fullName})
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="btn-primary mt-2 w-full"
                >
                  Sign in / Demo account
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer disclaimer */}
      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-semibold text-slate-800">{DISCLAIMER_TEXT}</p>
            <p className="mt-1">
              Portfolio redesign built in Local Demo Mode with sample data inspired by public CC0
              schedules. No real bookings, payments, Aadhaar numbers, or passwords are collected.
            </p>
          </div>
          <div className="no-print flex shrink-0 items-center gap-4 font-semibold text-primary">
            <Link href="/pnr" className="hover:underline">
              PNR Status
            </Link>
            <Link href="/bookings" className="hover:underline">
              My Bookings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

