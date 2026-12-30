import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://sidefind-music.vercel.app";
  return [
    { url: `${base}/` },
    { url: `${base}/bitchord-forks` },
  ];
}
