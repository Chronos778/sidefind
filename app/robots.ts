import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // /admin stays crawlable: its noindex header only works if crawlers can read it.
      disallow: "/api/",
    },
    sitemap: "https://sidefind-music.vercel.app/sitemap.xml",
  };
}
