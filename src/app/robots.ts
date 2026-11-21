import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { productionOrigin, publicSearchHost } from "../server/public-site";

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!publicSearchHost((await headers()).get("host"))) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/dashboard", "/workspace", "/billing", "/account", "/forgot-password", "/reset-password", "/design-preview"],
    },
    sitemap: productionOrigin + "/sitemap.xml",
  };
}
