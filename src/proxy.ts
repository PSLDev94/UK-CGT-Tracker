import { NextRequest, NextResponse } from "next/server";
import { publicSearchHost, publicSearchPaths } from "./server/public-site";
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if ((path === "/design-preview" || path.startsWith("/design-preview/")) && process.env.RAILWAY_ENVIRONMENT_NAME !== "staging") {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'${dev ? " ws: wss:" : ""}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; frame-src 'none'`;
  const headers = new Headers(request.headers);
  const canonicalHost = publicSearchHost(request.headers.get("host"));
  const publicPage = canonicalHost && publicSearchPaths.includes(path);
  headers.set("x-cgt-public-path", publicPage ? path : "");
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  // Keep support email links usable under the nonce-based CSP and without JavaScript.
  const hasSupportEmail = ["/contact", "/dashboard/contact", "/privacy", "/terms"].includes(path);
  response.headers.set("Cache-Control", hasSupportEmail ? "private, no-store, no-transform" : "private, no-store");
  if (publicPage) response.headers.set("X-Robots-Tag", "index, follow");
  if (canonicalHost && (path === "/robots.txt" || path === "/sitemap.xml"))
    response.headers.set("X-Robots-Tag", "noindex, follow");
  return response;
}
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|logo.svg|og-image.png|templates/).*)",
  ],
};
