import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { productionOrigin, publicSearchHost, publicSearchPaths } from "../server/public-site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!publicSearchHost((await headers()).get("host"))) notFound();
  return publicSearchPaths.map(path => ({ url: new URL(path, productionOrigin).href }));
}
