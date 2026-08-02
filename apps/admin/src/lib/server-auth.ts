import { cookies } from "next/headers";
import { AuthTokenPayload } from "@repo/types";
import { verifyJwtEdge } from "./edge-jwt";

export const AUTH_COOKIE_NAME = "auth_token";

export async function getServerAuth(): Promise<{
  token: string | null;
  session: AuthTokenPayload | null;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value ?? null;
  if (!token) {
    return { token: null, session: null };
  }

  const session = await verifyJwtEdge(token);
  if (!session) {
    return { token: null, session: null };
  }

  return { token, session };
}
