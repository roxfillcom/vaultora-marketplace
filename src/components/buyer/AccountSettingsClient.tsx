"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Laptop, Mail, ShieldCheck, Trash2 } from "lucide-react";

type SessionRow = {
  id: string;
  deviceLabel: string | null;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
};

export function AccountSettingsClient({
  initialProfile,
  initialSessions,
  isPrivileged,
}: {
  initialProfile: {
    name: string;
    email: string;
    pendingEmail: string | null;
    emailVerified: boolean;
    mfaEnabled: boolean;
    preferredCurrency: string;
    notifications: {
      emailSales: boolean;
      emailPayments: boolean;
      emailAffiliates: boolean;
      emailReviews: boolean;
      emailSecurity: boolean;
      emailMarketing: boolean;
    };
  };
  initialSessions: SessionRow[];
  isPrivileged: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialProfile.name);
  const [newEmail, setNewEmail] = useState("");
  const [notif, setNotif] = useState(initialProfile.notifications);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [sessions, setSessions] = useState(initialSessions);
  const [mfaSetup, setMfaSetup] = useState<{
    qrDataUrl: string;
    manualSecret: string;
    recoveryCodes: string[];
  } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaEnabled, setMfaEnabled] = useState(initialProfile.mfaEnabled);
  const [deactivatePassword, setDeactivatePassword] = useState("");
  const [deactivateText, setDeactivateText] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        ...(newEmail.trim() ? { newEmail: newEmail.trim() } : {}),
        notifications: notif,
      }),
    });
    const d = await res.json();
    if (!res.ok) setErrorMsg(d.error || "Update failed");
    else {
      setStatusMsg(d.message);
      setNewEmail("");
      router.refresh();
    }
  }

  async function resendVerification() {
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    const d = await res.json();
    if (!res.ok) setErrorMsg(d.error || "Failed to dispatch verification email");
    else setStatusMsg(d.message);
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const d = await res.json();
    if (!res.ok) setErrorMsg(d.error || "Password update failed");
    else {
      setStatusMsg(d.message);
      setCurrentPassword("");
      setNewPassword("");
    }
  }

  async function startMfaSetup() {
    setErrorMsg(null);
    const res = await fetch("/api/account/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setup" }),
    });
    const d = await res.json();
    if (!res.ok) setErrorMsg(d.error);
    else setMfaSetup(d);
  }

  async function enableMfa(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/account/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enable", code: mfaCode }),
    });
    const d = await res.json();
    if (!res.ok) setErrorMsg(d.error);
    else {
      setMfaEnabled(true);
      setMfaSetup(null);
      setMfaCode("");
      setStatusMsg(d.message);
      router.refresh();
    }
  }

  async function revokeSession(sessionId?: string, revokeAllOthers?: boolean) {
    const res = await fetch("/api/account/sessions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, revokeAllOthers }),
    });
    if (res.ok) {
      if (revokeAllOthers) {
        setSessions((prev) => prev.filter((s) => s.isCurrent));
      } else if (sessionId) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      }
      setStatusMsg("Session revoked.");
    }
  }

  async function deactivateAccount(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/account/deactivate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        confirmText: deactivateText,
        password: deactivatePassword || undefined,
      }),
    });
    const d = await res.json();
    if (!res.ok) setErrorMsg(d.error);
    else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {statusMsg && (
        <div className="p-3.5 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-sm text-[#22C55E]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Profile & Notifications */}
      <form
        onSubmit={saveProfile}
        className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Profile & Email</h2>
          {!initialProfile.emailVerified && (
            <button
              type="button"
              onClick={resendVerification}
              className="text-xs font-semibold text-[#60A5FA] hover:underline cursor-pointer"
            >
              Resend Verification Email
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">
              Current Email ({initialProfile.emailVerified ? "Verified" : "Unverified"})
            </label>
            <div className="h-10 px-3 rounded-lg bg-[#070B14] border border-[#1E293B] text-sm text-[#94A3B8] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#64748B]" />
              <span>{initialProfile.email}</span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#94A3B8] mb-1.5">
            Change Email (requires verification)
          </label>
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="new-email@example.com"
            className="w-full sm:w-1/2 h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
          {initialProfile.pendingEmail && (
            <p className="text-xs text-[#F59E0B] mt-1">
              Pending confirmation for: {initialProfile.pendingEmail}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-[#1E293B] space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Notification Preferences
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5 text-sm text-[#94A3B8]">
            {[
              ["emailPayments", "Payment & receipt emails"],
              ["emailSales", "Seller new order notifications"],
              ["emailAffiliates", "Affiliate conversion & commission updates"],
              ["emailSecurity", "Security & login alerts"],
              ["emailReviews", "Product review notifications"],
              ["emailMarketing", "Optional product & checkout reminders"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notif[key as keyof typeof notif]}
                  onChange={(e) =>
                    setNotif((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="accent-[#2563EB]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold cursor-pointer"
        >
          Save Settings
        </button>
      </form>

      {/* TOTP MFA */}
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#60A5FA]" />
              <h2 className="text-lg font-semibold text-white">
                Two-Factor Authentication (TOTP MFA)
              </h2>
            </div>
            <p className="text-sm text-[#94A3B8]">
              {isPrivileged
                ? "Mandatory for Admin / Super Admin accounts before accessing /control-center."
                : "Protect your account, wallet, and store with an authenticator app."}
            </p>
          </div>
          {!mfaEnabled && !mfaSetup && (
            <button
              type="button"
              onClick={startMfaSetup}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold cursor-pointer w-fit"
            >
              Enable TOTP MFA
            </button>
          )}
          {mfaEnabled && (
            <span className="px-3 py-1 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/30 text-xs font-semibold text-[#22C55E] w-fit">
              MFA Enabled
            </span>
          )}
        </div>

        {mfaSetup && (
          <form onSubmit={enableMfa} className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mfaSetup.qrDataUrl}
                alt="Authenticator QR Code"
                className="w-40 h-40 rounded-lg bg-white p-2"
              />
              <div className="space-y-3 text-xs text-[#94A3B8]">
                <p className="text-sm font-medium text-white">
                  Scan this QR code in Google Authenticator, Authy, or 1Password:
                </p>
                <p className="font-mono bg-[#070B14] px-3 py-2 rounded border border-[#1E293B] text-white break-all">
                  Manual Key: {mfaSetup.manualSecret}
                </p>
                <div>
                  <p className="font-semibold text-white mb-1">Save your single-use recovery codes:</p>
                  <div className="grid grid-cols-2 gap-1 font-mono text-[11px] text-[#60A5FA]">
                    {mfaSetup.recoveryCodes.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="Enter 6-digit code to activate"
                className="h-10 px-3 rounded-lg bg-[#070B14] border border-[#1E293B] text-sm font-mono text-white"
              />
              <button
                type="submit"
                className="px-5 h-10 rounded-lg bg-[#22C55E] text-[#070B14] font-semibold text-sm cursor-pointer"
              >
                Verify & Activate MFA
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Password Update */}
      <form
        onSubmit={updatePassword}
        className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#60A5FA]" />
          <h2 className="text-lg font-semibold text-white">Change Password</h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New strong password"
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#0B1220] hover:bg-[#142136] border border-[#1E293B] text-sm font-semibold text-white cursor-pointer"
        >
          Update Password & Rotate Session
        </button>
      </form>

      {/* Active Sessions */}
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Laptop className="w-5 h-5 text-[#60A5FA]" />
            <h2 className="text-lg font-semibold text-white">Active Sessions</h2>
          </div>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={() => revokeSession(undefined, true)}
              className="text-xs font-medium text-[#EF4444] hover:underline cursor-pointer"
            >
              Sign out other devices
            </button>
          )}
        </div>
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="bg-[#0B1220] border border-[#1E293B] rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-sm"
            >
              <div>
                <p className="font-medium text-white">
                  {s.deviceLabel || "Browser Session"}{" "}
                  {s.isCurrent && (
                    <span className="text-xs text-[#22C55E] ml-1">(Current)</span>
                  )}
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Last active: {new Date(s.lastSeenAt).toLocaleString()}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => revokeSession(s.id)}
                  className="text-xs text-[#EF4444] hover:underline cursor-pointer"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Deactivate Account */}
      <form
        onSubmit={deactivateAccount}
        className="bg-[#101A2B] border border-[#EF4444]/30 rounded-xl p-6 space-y-3"
      >
        <div className="flex items-center gap-2 text-[#EF4444]">
          <Trash2 className="w-4 h-4" />
          <h2 className="text-base font-semibold">Deactivate Account</h2>
        </div>
        <p className="text-xs text-[#94A3B8]">
          Deactivating revokes all active sessions. Type <code className="text-white">DEACTIVATE</code> and verify your password to confirm.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={deactivateText}
            onChange={(e) => setDeactivateText(e.target.value)}
            placeholder="Type DEACTIVATE"
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
          <input
            type="password"
            value={deactivatePassword}
            onChange={(e) => setDeactivatePassword(e.target.value)}
            placeholder="Current password"
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/30 text-[#EF4444] text-xs font-semibold cursor-pointer"
        >
          Deactivate My Account
        </button>
      </form>
    </div>
  );
}
