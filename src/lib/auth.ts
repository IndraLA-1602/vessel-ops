import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { UserRole, UserSession } from "./types";

const COOKIE_NAME = "vessel_ops_session";
const SESSION_SECRET =
  process.env.SESSION_SECRET || "rendal-vessel-ops-2026-secure-session-key";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface TokenPayload extends UserSession {
  exp: number;
}

export function signSession(user: UserSession): string {
  const payload: TokenPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): UserSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as TokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: parsed.id,
      username: parsed.username,
      full_name: parsed.full_name,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<UserSession | null> {
  // 1. Check Authorization: Bearer <token> header (works reliably inside cross-site iframes)
  try {
    const hdrs = await headers();
    const authHeader = hdrs.get("authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
      const bearerUser = verifySessionToken(authHeader.slice(7).trim());
      if (bearerUser) return bearerUser;
    }
  } catch {
    // ignore
  }

  // 2. Fallback to HttpOnly cookie
  try {
    const store = await cookies();
    const token = store.get(COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

export function attachSessionCookie(res: NextResponse, user: UserSession): string {
  const token = signSession(user);
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return token;
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<{ user: UserSession } | { error: NextResponse }> {
  const user = await getSession();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Sesi belum masuk. Silakan login terlebih dahulu." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json(
        {
          error: `Akses ditolak. Fitur ini hanya untuk role: ${allowedRoles
            .map((r) => r.toUpperCase())
            .join(", ")}.`,
        },
        { status: 403 }
      ),
    };
  }
  return { user };
}
