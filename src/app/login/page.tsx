"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { bookingRepo } from "@/lib/booking-repository";
import { DEMO_USER_EMAIL, DEMO_USER_PASS } from "@/lib/utils";

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";
  const { refreshUser, notify } = useAuth();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleDemoLogin = () => {
    const res = bookingRepo.loginDemoReviewer();
    if (res.ok) {
      refreshUser();
      notify("Signed in as Demo Reviewer.", "success");
      router.push(nextUrl);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (mode === "signup" && fullName.trim().length < 2) {
      setError("Enter your name (at least 2 characters).");
      return;
    }

    const res =
      mode === "login"
        ? bookingRepo.login(email, password)
        : bookingRepo.signUp(fullName, email, password);

    if (!res.ok) {
      setError(res.message);
      return;
    }
    refreshUser();
    notify(mode === "login" ? "Signed in!" : "Demo account created!", "success");
    router.push(nextUrl);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">
          {mode === "login" ? "Sign in to RailEase" : "Create a demo account"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Local demo auth stored in your browser. <strong>Never</strong> enter real IRCTC passwords.
        </p>

        <button type="button" onClick={handleDemoLogin} className="btn-accent mt-5 w-full">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Try demo reviewer account (1 click)
        </button>
        <p className="mt-1.5 text-center text-xs text-slate-500">
          {DEMO_USER_EMAIL} / {DEMO_USER_PASS} (pre-seeded with fake passengers &amp; booking)
        </p>

        <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          or continue with email
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {mode === "signup" && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Full name (made-up okay)
              </label>
              <input
                id="auth-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Kulkarni"
                className="input-field"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-semibold text-slate-700">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-semibold text-slate-700">
              Demo password
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="input-field"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full">
            {mode === "login" ? "Sign in" : "Create demo account"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          {mode === "login" ? "Don't have a demo account? " : "Already registered? "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError("");
            }}
            className="font-semibold text-primary hover:underline"
          >
            {mode === "login" ? "Sign up" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-12 text-center text-sm text-slate-600">
          Loading sign in…
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}

