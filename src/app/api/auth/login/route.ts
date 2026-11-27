import { NextResponse } from "next/server";
import { enforceApiRateLimit, handleApiError } from "@/lib/api-helpers";
import {
  authenticateDemoUser,
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { loginInputSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const rateLimited = enforceApiRateLimit(request, "auth_login", 20, 15 * 60 * 1000);
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const parsed = loginInputSchema.parse(body);
    const user = authenticateDemoUser(parsed.email, parsed.password);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    const token = createSessionToken(user);
    const response = NextResponse.json({
      user: {
        email: user.email,
        name: user.name,
        role: user.role,
        workspaceSlug: user.workspaceSlug,
      },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
