"use client";

import Link from "next/link";
import React, { useState } from "react";
import { APP_CONFIG } from "@/lib/appConfig";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { QuotaStatus } from "@/lib/usageLimits";

interface AuthBarProps {
  cloudEnabled: boolean;
  userEmail: string | null;
  quota: QuotaStatus | null;
  onSignedOut: () => void;
}

function getAuthErrorMessage(message: string, provider: "google" | "email"): string {
  const lower = message.toLowerCase();
  if (
    lower.includes("provider is not enabled") ||
    lower.includes("unsupported provider")
  ) {
    return provider === "google"
      ? "Google sign-in is not enabled in Supabase yet. Use Email Link below, or enable Google under Authentication → Providers in Supabase."
      : "Email sign-in is not enabled in Supabase yet. Enable Email under Authentication → Providers in Supabase.";
  }
  if (lower.includes("redirect") && lower.includes("not allowed")) {
    return "This site URL is not allowed in Supabase. Add this site and /auth/callback under Authentication → URL Configuration.";
  }
  return message || "Sign-in failed. Please try again.";
}

export function AuthBar({
  cloudEnabled,
  userEmail,
  quota,
  onSignedOut,
}: AuthBarProps) {
  const [emailInput, setEmailInput] = useState("");
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!cloudEnabled) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
        <span>
          <strong className="text-slate-800">Local mode active</strong> — your
          lessons and progress save in this browser.
        </span>
        <span className="text-[11px] text-slate-400">
          Cloud sign-in is not configured.
        </span>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    setBusy(true);
    setAuthNotice(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setAuthNotice(getAuthErrorMessage(error.message, "google"));
        setBusy(false);
      }
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? getAuthErrorMessage(err.message, "google")
          : "Google sign-in failed. Please try again."
      );
      setBusy(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createBrowserSupabaseClient();
    if (!supabase || !emailInput.trim()) return;
    setBusy(true);
    setAuthNotice(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: emailInput.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setAuthNotice(getAuthErrorMessage(error.message, "email"));
      } else {
        setAuthNotice("Magic login link sent! Check your email inbox.");
        setShowEmailForm(false);
      }
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? getAuthErrorMessage(err.message, "email")
          : "Could not send the login link."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    setBusy(true);
    try {
      await supabase.auth.signOut();
      onSignedOut();
    } catch {
      setAuthNotice("Sign out failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (userEmail) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-100 bg-white px-4 py-3 text-xs shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-800">{userEmail}</span>
          {quota && (
            <>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-800">
                {quota.planTier === "free"
                  ? APP_CONFIG.paymentsEnabled
                    ? "Free Plan"
                    : "Free Beta"
                  : quota.planTier === "term_pass"
                  ? "Exam Term Pass"
                  : "Annual Pass"}
              </span>
              <span className="text-slate-600">
                Scans: <strong>{quota.scansUsed}</strong>/{quota.scansLimit} •
                Checks: <strong>{quota.checksUsed}</strong>/{quota.checksLimit}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {APP_CONFIG.paymentsEnabled && quota?.planTier === "free" && (
            <Link
              href="/pricing"
              className="rounded-lg bg-indigo-600 px-2.5 py-1 font-bold text-white hover:bg-indigo-700"
            >
              Upgrade
            </Link>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleSignOut}
            className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-50"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 to-violet-50/70 px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium text-slate-800">
          Sign in to scan your own textbook pages, save chapters to the cloud,
          and use live AI checking.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="rounded-xl bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Sign in with Google
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowEmailForm((prev) => !prev)}
            className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 font-bold text-indigo-700 hover:bg-indigo-50"
          >
            Email Link
          </button>
        </div>
      </div>

      {showEmailForm && (
        <form
          onSubmit={handleMagicLink}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="email"
            required
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="parent@example.com"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-slate-900 px-3 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busy ? "Sending..." : "Send Login Link"}
          </button>
        </form>
      )}

      {authNotice && (
        <p className="mt-2 font-medium text-indigo-900">{authNotice}</p>
      )}
    </div>
  );
}
