import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Groceries.Cooking",
    short_name: "Groceries",
    description: "Plan meals, save recipes and build your grocery list.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3eee7",
    theme_color: "#6a6f63",
    // Lets Android show Groceries.Cooking in the Share menu; shared links open the recipe importer.
    share_target: {
      action: "/recipes/new",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
