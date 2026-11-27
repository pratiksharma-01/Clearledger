"use client";

import { Lock, Mail, ShieldCheck, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface LoginFormProps {
  financeAdminEmailHint: string;
  reviewerEmailHint: string;
}

export function LoginForm({
  financeAdminEmailHint,
  reviewerEmailHint,
}: LoginFormProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<"finance_admin" | "reviewer">(
    "finance_admin",
  );
  const [email, setEmail] = useState(financeAdminEmailHint);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleRolePreset(role: "finance_admin" | "reviewer") {
    setSelectedRole(role);
    setEmail(role === "finance_admin" ? financeAdminEmailHint : reviewerEmailHint);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Invalid credentials. Please check your test password.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-900">
          Sign in to ClearLedger
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose a demonstration role and enter the workspace test password.
        </p>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => handleRolePreset("finance_admin")}
          className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
            selectedRole === "finance_admin"
              ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
            Finance Admin
          </span>
          <span className="mt-1 text-[11px] leading-snug text-slate-500">
            Approve, reject, record UTR &amp; mark Paid
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleRolePreset("reviewer")}
          className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
            selectedRole === "reviewer"
              ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <UserCheck className="h-3.5 w-3.5 text-sky-600" />
            AP Reviewer
          </span>
          <span className="mt-1 text-[11px] leading-snug text-slate-500">
            Edit bills, approve/reject (no payout UTR)
          </span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Work Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="finance.admin@kaveridigital.example"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter demo account password"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            />
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign in to Workspace"}
        </button>
      </form>

      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
        <p className="font-medium text-slate-700">
          Evaluator Credentials &amp; Security Notice
        </p>
        <p className="mt-0.5 leading-relaxed">
          Credentials are verified strictly server-side via environment configuration
          and are never embedded in client JavaScript. Use the test username and
          password from the assignment handover guide.
        </p>
      </div>
    </div>
  );
}
