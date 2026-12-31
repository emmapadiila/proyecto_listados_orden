import type { MetadataRoute } from "next";
import { appConfig } from "@/config/app";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${appConfig.name} · ${appConfig.tagline}`,
    short_name: appConfig.name,
    description: appConfig.description,
    lang: appConfig.lang,
    id: "/",
    scope: "/",
    start_url: "/listados",
    orientation: "any",
    categories: ["finance", "business"],
    display: "standalone",
    background_color: appConfig.themeColor,
    theme_color: appConfig.themeColor,
    shortcuts: [
      { name: "Mis listados", url: "/listados" },
      { name: "Préstamos", url: "/prestamos" },
      { name: "Panel", url: "/panel" },
    ],
    icons: [
      { src: "/icons/cifra-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/cifra-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/cifra-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
