"use client";

import React, { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { bookingRepo } from "@/lib/booking-repository";
import type { User } from "@/lib/types";
import { DEMO_USER_EMAIL, DEMO_USER_PASS } from "@/lib/utils";
import { useAuth } from "./AuthProvider";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  title?: string;
}

export function AuthModal({
  open,
  onClose,
  onSuccess,
  title = "Sign in to hold your seats",
}: AuthModalProps) {
  const { refreshUser, notify } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  const handleDemoLogin = () => {
    const res = bookingRepo.loginDemoReviewer();
    if (res.ok) {
      refreshUser();
      notify("Signed in as Demo Reviewer.", "success");
      onSuccess(res.data);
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
    notify(mode === "login" ? "Welcome back!" : "Demo account created!", "success");
    onSuccess(res.data);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 id="auth-modal-title" className="pr-8 text-xl font-bold text-slate-900">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Your selected seats are preserved. Local demo only — never use your real IRCTC password.
        </p>

        <button type="button" onClick={handleDemoLogin} className="btn-accent mt-5 w-full">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Try demo reviewer account (1 click)
        </button>
        <p className="mt-1.5 text-center text-xs text-slate-500">
          Uses {DEMO_USER_EMAIL} / {DEMO_USER_PASS} (fake data)
        </p>

        <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          or use email
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          {mode === "signup" && (
            <div>
              <label htmlFor="modal-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Full name (made-up okay)
              </label>
              <input
                id="modal-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field"
                placeholder="e.g. Aarav Kulkarni"
              />
            </div>
          )}
          <div>
            <label htmlFor="modal-email" className="mb-1 block text-xs font-semibold text-slate-700">
              Email
            </label>
            <input
              id="modal-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="modal-password" className="mb-1 block text-xs font-semibold text-slate-700">
              Demo password
            </label>
            <input
              id="modal-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="At least 6 characters"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full">
            {mode === "login" ? "Sign in & hold seats" : "Create demo account & hold seats"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-600">
          {mode === "login" ? "New here? " : "Already have a demo account? "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError("");
            }}
            className="font-semibold text-primary hover:underline"
          >
            {mode === "login" ? "Create an account" : "Sign in instead"}
          </button>
        </p>
      </div>
    </div>
  );
}

