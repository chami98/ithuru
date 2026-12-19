import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ithuru",
    short_name: "Ithuru",
    description: "Know how much you can safely spend today.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#00635f",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
