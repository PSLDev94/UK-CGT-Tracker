import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { globSync } from "node:fs";
import sitemap from "../src/app/sitemap";
import robots from "../src/app/robots";
import { proxy } from "../src/proxy";
import { productionOrigin, productionTrader, publicBillingMode, publicSearchPaths, workspaceBillingEnabled } from "../src/server/public-site";

const requestHeaders = vi.hoisted(() => ({ value: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders.value }));
afterEach(() => vi.unstubAllEnvs());

function production() {
  vi.stubEnv("RAILWAY_ENVIRONMENT_NAME", "production");
  vi.stubEnv("APP_ORIGIN", productionOrigin);
  vi.stubEnv("STRIPE_MODE", "live");
  vi.stubEnv("BILLING_ENABLED", "true");
  vi.stubEnv("TRADER_LEGAL_NAME", "Synthetic trader");
  vi.stubEnv("TRADER_GEOGRAPHIC_ADDRESS", "Synthetic business address");
}

function request(host: string, path: string) {
  return proxy(new NextRequest(`https://${host}${path}`, {
    headers: { host, "x-cgt-public-path": "/pricing" },
  }));
}

describe("production public site", () => {
  it("keeps support email visible through the edge without changing other pages' cache policy", () => {
    for (const path of ["/contact", "/contact?topic=billing", "/dashboard/contact", "/privacy", "/terms"]) {
      const response = request("www.cgttracker.com", path);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store, no-transform");
      expect(response.headers.get("Content-Security-Policy")).toContain("'strict-dynamic'");
    }
    expect(request("www.cgttracker.com", "/pricing").headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("opens public crawling only on the canonical production host and public routes", () => {
    production();
    for (const path of publicSearchPaths) {
      const response = request("www.cgttracker.com", path + "?utm_source=example");
      expect(response.headers.get("x-robots-tag")).toBe("index, follow");
      expect(response.headers.get("x-middleware-request-x-cgt-public-path")).toBe(path);
    }
    for (const [host, path] of [
      ["preview.up.railway.app", "/pricing"],
      ["www.cgttracker.com", "/dashboard/reports"],
      ["www.cgttracker.com", "/account/reset"],
      ["www.cgttracker.com", "/login"],
      ["www.cgttracker.com", "/signup"],
      ["www.cgttracker.com", "/tools"],
      ["www.cgttracker.com", "/guide/missing"],
      ["www.cgttracker.com", "/pricing/missing"],
    ] as const) {
      const response = request(host, path);
      expect(response.headers.get("x-middleware-request-x-cgt-public-path")).toBe("");
      expect(response.headers.get("x-robots-tag")).not.toBe("index, follow");
    }
    expect(request("www.cgttracker.com", "/design-preview").status).toBe(404);
    vi.stubEnv("RAILWAY_ENVIRONMENT_NAME", "staging");
    expect(request("www.cgttracker.com", "/pricing").headers.get("x-middleware-request-x-cgt-public-path")).toBe("");
    expect(publicBillingMode()).toBe("preview");
  });
  it("lists each published page once, omits unverified dates, and advertises the sitemap only on the genuine public host", async () => {
    production();
    requestHeaders.value = new Headers({ host: "www.cgttracker.com" });
    const files = globSync("{guide,tools}/**/page.tsx", { cwd: "src/app" });
    const expected = ["/", "/pricing", "/supported-brokers", "/sample-calculation", "/terms", "/privacy", "/contact",
      ...files.map(file => "/" + file.replace(/\/page\.tsx$/, ""))].sort();
    const urls = await sitemap();
    expect(urls.map(row => new URL(row.url).pathname).sort()).toEqual(expected);
    expect(urls.every(row => new URL(row.url).origin === productionOrigin && !("lastModified" in row))).toBe(true);
    const rules = await robots();
    expect(rules.sitemap).toBe(productionOrigin + "/sitemap.xml");
    expect(rules.rules).toMatchObject({ allow: "/", disallow: expect.arrayContaining(["/api/", "/dashboard"]) });
    expect(rules.rules).not.toMatchObject({ disallow: expect.arrayContaining(["/login"]) });
    expect(rules.rules).not.toMatchObject({ disallow: expect.arrayContaining(["/signup"]) });
    for (const [environment, host] of [["production", "preview.example"], ["staging", "www.cgttracker.com"]] as const) {
      vi.stubEnv("RAILWAY_ENVIRONMENT_NAME", environment);
      requestHeaders.value = new Headers({ host });
      await expect(sitemap()).rejects.toThrow("404");
      expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    }
  });

  it("requires live mode, the canonical origin and trader disclosures before advertising live checkout", () => {
    production();
    expect(publicBillingMode()).toBe("live");
    vi.stubEnv("TRADER_GEOGRAPHIC_ADDRESS", " ");
    expect(productionTrader()).toBeNull();
    expect(publicBillingMode()).toBe("unavailable");
    vi.stubEnv("TRADER_GEOGRAPHIC_ADDRESS", "Synthetic business address");
    vi.stubEnv("STRIPE_MODE", "test");
    expect(publicBillingMode()).toBe("unavailable");
    vi.stubEnv("STRIPE_MODE", "live");
    vi.stubEnv("APP_ORIGIN", "https://preview.up.railway.app");
    expect(publicBillingMode()).toBe("unavailable");
  });
  it("keeps an intentional free launch distinct from blocking new sales on an existing paid service", () => {
    production();
    vi.stubEnv("TRADER_GEOGRAPHIC_ADDRESS", "");
    expect(publicBillingMode()).toBe("unavailable");
    expect(workspaceBillingEnabled()).toBe(true);
    vi.stubEnv("BILLING_ENABLED", "false");
    expect(workspaceBillingEnabled()).toBe(false);
    expect(publicBillingMode()).toBe("unavailable");
    vi.stubEnv("RAILWAY_ENVIRONMENT_NAME", "staging");
    expect(workspaceBillingEnabled()).toBe(true);
    expect(publicBillingMode()).toBe("preview");
  });
});
