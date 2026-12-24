"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { bookingRepo } from "@/lib/booking-repository";
import type { User } from "@/lib/types";

interface ToastMessage {
  id: number;
  text: string;
  tone: "info" | "success" | "error";
}

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  syncVersion: number;
  refreshUser: () => void;
  loginDemo: () => User | null;
  logout: () => void;
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const refreshUser = useCallback(() => {
    setUser(bookingRepo.getCurrentUser());
  }, []);

  useEffect(() => {
    refreshUser();
    setReady(true);

    // Cross-tab real-time sync so holds/cancellations reflect immediately
    const onStorage = (e: StorageEvent) => {
      if (e.key === "railease_local_db_v1" || e.key === "railease_session_user_id_v1") {
        refreshUser();
        setSyncVersion((v) => v + 1);
      }
    };
    window.addEventListener("storage", onStorage);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(bookingRepo.syncChannelName);
      channel.onmessage = () => {
        setSyncVersion((v) => v + 1);
      };
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      if (channel) channel.close();
    };
  }, [refreshUser]);

  const notify = useCallback((text: string, tone: ToastMessage["tone"] = "info") => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4000);
  }, []);

  const loginDemo = useCallback(() => {
    const res = bookingRepo.loginDemoReviewer();
    if (res.ok) {
      setUser(res.data);
      notify("Signed in as Demo Reviewer (fake data only).", "success");
      return res.data;
    }
    notify(res.message, "error");
    return null;
  }, [notify]);

  const logout = useCallback(() => {
    bookingRepo.logout();
    setUser(null);
    notify("Signed out.", "info");
  }, [notify]);

  return (
    <AuthContext.Provider value={{ user, ready, syncVersion, refreshUser, loginDemo, logout, notify }}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 md:bottom-6"
        >
          <div
            className={
              toast.tone === "success"
                ? "rounded-xl border border-emerald-200 bg-emerald-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
                : toast.tone === "error"
                ? "rounded-xl border border-red-200 bg-red-800 px-4 py-3 text-sm font-medium text-white shadow-lg"
                : "rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
            }
          >
            {toast.text}
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

