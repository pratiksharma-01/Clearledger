import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { ActorContext } from "@/lib/rbac";

export const SESSION_COOKIE_NAME = "clearledger_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionUser {
  email: string;
  name: string;
  role: "finance_admin" | "reviewer";
  workspaceSlug: string;
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production.");
  }
  return "clearledger-dev-only-session-secret-not-for-prod";
}

export function constantTimeEqual(a: string, b: string): boolean {
  const aHash = crypto.createHash("sha256").update(a, "utf8").digest();
  const bHash = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(
  user: Omit<SessionUser, "exp">,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const session: SessionUser = {
    ...user,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): SessionUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expectedSig = signPayload(payloadB64);
  if (!constantTimeEqual(signature, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as Partial<SessionUser>;

    if (
      typeof parsed.email !== "string" ||
      typeof parsed.name !== "string" ||
      (parsed.role !== "finance_admin" && parsed.role !== "reviewer") ||
      typeof parsed.workspaceSlug !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= nowSeconds) {
      return null;
    }

    return parsed as SessionUser;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}

export function sessionUserToActor(user: SessionUser): ActorContext {
  return {
    actorType: "human",
    actorRole: user.role,
    actorLabel: `${user.name} (${user.email})`,
  };
}

interface DemoCredentialRecord {
  email: string;
  password: string;
  name: string;
  role: "finance_admin" | "reviewer";
  workspaceSlug: string;
}

function getConfiguredDemoAccounts(): DemoCredentialRecord[] {
  const accounts: DemoCredentialRecord[] = [];
  const adminEmail = process.env.DEMO_FINANCE_ADMIN_EMAIL?.trim();
  const adminPass = process.env.DEMO_FINANCE_ADMIN_PASSWORD;
  const reviewerEmail = process.env.DEMO_REVIEWER_EMAIL?.trim();
  const reviewerPass = process.env.DEMO_REVIEWER_PASSWORD;

  if (adminEmail && adminPass) {
    accounts.push({
      email: adminEmail.toLowerCase(),
      password: adminPass,
      name: "Aarav Mehta (Finance Admin)",
      role: "finance_admin",
      workspaceSlug: "kaveri-digital-studio",
    });
  }

  if (reviewerEmail && reviewerPass) {
    accounts.push({
      email: reviewerEmail.toLowerCase(),
      password: reviewerPass,
      name: "Priya Nair (AP Reviewer)",
      role: "reviewer",
      workspaceSlug: "kaveri-digital-studio",
    });
  }

  return accounts;
}

export function authenticateDemoUser(
  email: string,
  password: string,
): Omit<SessionUser, "exp"> | null {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  const accounts = getConfiguredDemoAccounts();
  for (const account of accounts) {
    if (
      constantTimeEqual(normalizedEmail, account.email) &&
      constantTimeEqual(password, account.password)
    ) {
      return {
        email: account.email,
        name: account.name,
        role: account.role,
        workspaceSlug: account.workspaceSlug,
      };
    }
  }
  return null;
}

export function verifyMcpBearerToken(rawHeaderOrToken: string | null | undefined): boolean {
  const expectedToken = process.env.MCP_BEARER_TOKEN?.trim();
  if (!expectedToken || !rawHeaderOrToken) {
    return false;
  }
  const trimmed = rawHeaderOrToken.trim();
  const token = trimmed.toLowerCase().startsWith("bearer ")
    ? trimmed.slice(7).trim()
    : trimmed;

  if (!token) return false;
  return constantTimeEqual(token, expectedToken);
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
