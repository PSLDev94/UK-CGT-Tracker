export const productionOrigin = "https://www.cgttracker.com";

export function isProductionSite() {
  return process.env.RAILWAY_ENVIRONMENT_NAME === "production" &&
    process.env.APP_ORIGIN === productionOrigin;
}

export function productionTrader() {
  if (!isProductionSite()) return null;
  const legalName = process.env.TRADER_LEGAL_NAME?.trim();
  const address = process.env.TRADER_GEOGRAPHIC_ADDRESS?.trim();
  if (!legalName || !address) return null;
  return { legalName, address, registration: process.env.TRADER_REGISTRATION_DETAILS?.trim() };
}

export function publicBillingMode(): "live" | "preview" | "unavailable" {
  if (process.env.RAILWAY_ENVIRONMENT_NAME !== "production") return "preview";
  return productionTrader() && process.env.STRIPE_MODE === "live" &&
    process.env.BILLING_ENABLED === "true" ? "live" : "unavailable";
}

export function workspaceBillingEnabled() {
  return process.env.RAILWAY_ENVIRONMENT_NAME !== "production" || process.env.BILLING_ENABLED === "true";
}

export function publicSearchHost(host: string | null) {
  return isProductionSite() && host?.toLowerCase() === "www.cgttracker.com";
}

// Only actual public HTML pages belong in the sitemap or receive indexing directives.
export const publicSearchPaths: readonly string[] = [
  "/",
  "/supported-brokers",
  "/sample-calculation",
  "/pricing",
  "/contact",
  "/privacy",
  "/terms",
  "/guide",
  "/guide/bed-and-breakfast-rule",
  "/guide/cgt-rates-2025-26",
  "/guide/freetrade-cgt",
  "/guide/hargreaves-lansdown-cgt",
  "/guide/sa108-how-to-fill-in",
  "/guide/section-104-pool",
  "/guide/trading-212-cgt",
  "/tools/bed-and-breakfast-calculator",
  "/tools/cgt-allowance-checker",
  "/tools/section-104-calculator",
];
