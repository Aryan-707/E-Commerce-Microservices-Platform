import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthTokenPayload } from "./auth";

const DEFAULT_JWT_SECRET = "dev-jwt-secret-change-in-production";

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function signJwt(
  payload: Omit<AuthTokenPayload, "iat" | "exp">,
  expiresInSeconds = 60 * 60 * 24 * 7,
  secret = getJwtSecret()
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: AuthTokenPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const headerSegment = base64UrlEncode(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  );
  const payloadSegment = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const signature = createHmac("sha256", secret)
    .update(signingInput)
    .digest("base64url");

  return `${signingInput}.${signature}`;
}

export function verifyJwt(
  token: string,
  secret = getJwtSecret()
): AuthTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerSegment, payloadSegment, signatureSegment] = parts;
  if (!headerSegment || !payloadSegment || !signatureSegment) return null;

  const signingInput = `${headerSegment}.${payloadSegment}`;
  const expectedSignature = createHmac("sha256", secret)
    .update(signingInput)
    .digest();

  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(signatureSegment, "base64url");
  } catch {
    return null;
  }

  if (
    expectedSignature.length !== actualSignature.length ||
    !timingSafeEqual(expectedSignature, actualSignature)
  ) {
    return null;
  }

  try {
    const header = JSON.parse(base64UrlDecode(headerSegment)) as {
      alg?: string;
    };
    if (header.alg !== "HS256") return null;

    const payload = JSON.parse(
      base64UrlDecode(payloadSegment)
    ) as AuthTokenPayload;
    if (!payload.userId || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function extractAuthToken(
  authorizationHeader?: string,
  cookieHeader?: string,
  cookieName = "auth_token"
): string | null {
  if (authorizationHeader?.startsWith("Bearer ")) {
    const token = authorizationHeader.slice("Bearer ".length).trim();
    if (token) return token;
  }

  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const [rawKey, ...rest] = part.trim().split("=");
      if (rawKey === cookieName) {
        const value = decodeURIComponent(rest.join("="));
        if (value) return value;
      }
    }
  }

  return null;
}

export type AuthCheckResult =
  | { ok: true; payload: AuthTokenPayload }
  | { ok: false; status: 401 | 403; message: string };

export function authenticateRequest(
  headers: { authorization?: string; cookie?: string },
  requireAdmin = false
): AuthCheckResult {
  const token = extractAuthToken(headers.authorization, headers.cookie);
  const payload = token ? verifyJwt(token) : null;

  if (!payload) {
    return { ok: false, status: 401, message: "You are not logged in!" };
  }

  if (requireAdmin && payload.role !== "admin") {
    return { ok: false, status: 403, message: "Unauthorized!" };
  }

  return { ok: true, payload };
}
