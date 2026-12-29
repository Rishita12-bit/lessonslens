import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/lib/appConfig";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_CONFIG.name} — Your Personal AI Language Teacher`,
    short_name: APP_CONFIG.name,
    description: APP_CONFIG.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#fbfaff",
    theme_color: "#4f46e5",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
