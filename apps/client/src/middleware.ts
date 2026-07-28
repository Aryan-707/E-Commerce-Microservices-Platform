import { NextRequest, NextResponse } from "next/server";
import { verifyJwtEdge } from "./lib/edge-jwt";

const PROTECTED_PATHS = ["/orders"];

export default async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requiresAuth = PROTECTED_PATHS.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (!requiresAuth) {
    return NextResponse.next();
  }

  const token = req.cookies.get("auth_token")?.value;
  const payload = token ? await verifyJwtEdge(token) : null;

  if (!payload) {
    const signInUrl = new URL("/sign-in", req.url);
    signInUrl.searchParams.set("redirect_url", pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
