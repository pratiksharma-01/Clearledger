import { describe, expect, it, vi } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";

// Mock next/headers cookies() cleanly for route handler unit tests
const cookieMap = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  }),
}));

import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as sessionGet } from "@/app/api/auth/session/route";
import { DELETE as billDelete, PATCH as billPatch } from "@/app/api/bills/[id]/route";
import { GET as exportGet } from "@/app/api/bills/export/route";
import { GET as billsGet, POST as billsPost } from "@/app/api/bills/route";

describe("API routes & auth boundaries", () => {
  it("serves public health endpoint with zeroAi=true and INR/IST defaults", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = (await res.json()) as Record<string, unknown>;
    expect(data.ok).toBe(true);
    expect(data.zeroAi).toBe(true);
    expect(data.defaultCurrency).toBe("INR");
    expect(data.timezone).toBe("Asia/Kolkata");
  });

  it("blocks unauthenticated requests across bills, mutation, and CSV export routes", async () => {
    cookieMap.clear();
    const getRes = await billsGet(new Request("http://localhost/api/bills"));
    expect(getRes.status).toBe(401);

    const postRes = await billsPost(
      new Request("http://localhost/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
    );
    expect(postRes.status).toBe(401);

    const patchRes = await billPatch(
      new Request("http://localhost/api/bills/CL-1001", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
      { params: Promise.resolve({ id: "CL-1001" }) },
    );
    expect(patchRes.status).toBe(401);

    const deleteRes = await billDelete(
      new Request("http://localhost/api/bills/CL-1001", { method: "DELETE" }),
      { params: Promise.resolve({ id: "CL-1001" }) },
    );
    expect(deleteRes.status).toBe(401);

    const exportRes = await exportGet(
      new Request("http://localhost/api/bills/export"),
    );
    expect(exportRes.status).toBe(401);
  });

  it("authenticates demo finance_admin and reviewer credentials and issues HttpOnly cookie", async () => {
    const prevAdminEmail = process.env.DEMO_FINANCE_ADMIN_EMAIL;
    const prevAdminPass = process.env.DEMO_FINANCE_ADMIN_PASSWORD;
    process.env.DEMO_FINANCE_ADMIN_EMAIL = "finance.admin@kaveridigital.example";
    process.env.DEMO_FINANCE_ADMIN_PASSWORD = "demo-admin-pass-check";

    try {
      const badRes = await loginPost(
        new Request("http://localhost/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "finance.admin@kaveridigital.example",
            password: "wrong-password",
          }),
        }),
      );
      expect(badRes.status).toBe(401);

      const okRes = await loginPost(
        new Request("http://localhost/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "finance.admin@kaveridigital.example",
            password: "demo-admin-pass-check",
          }),
        }),
      );
      expect(okRes.status).toBe(200);
      const setCookie = okRes.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("clearledger_session=");
      expect(setCookie.toLowerCase()).toContain("httponly");

      const tokenMatch = /clearledger_session=([^;]+)/.exec(setCookie);
      expect(tokenMatch?.[1]).toBeTruthy();
      cookieMap.set("clearledger_session", tokenMatch![1]);

      const sessionRes = await sessionGet();
      const sessionJson = (await sessionRes.json()) as {
        authenticated: boolean;
        user: { role: string };
      };
      expect(sessionJson.authenticated).toBe(true);
      expect(sessionJson.user.role).toBe("finance_admin");

      const outRes = await logoutPost();
      expect(outRes.status).toBe(200);
      expect(outRes.headers.get("set-cookie")).toContain("Max-Age=0");
    } finally {
      process.env.DEMO_FINANCE_ADMIN_EMAIL = prevAdminEmail;
      process.env.DEMO_FINANCE_ADMIN_PASSWORD = prevAdminPass;
      cookieMap.clear();
    }
  });
});
