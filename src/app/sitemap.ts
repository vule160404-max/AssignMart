import type { MetadataRoute } from "next";
import { ALL_CANONICAL_ROUTES } from "@/config/navigation";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (
    process.env.APP_BASE_URL?.trim() || "https://assignmart.forum"
  ).replace(/\/+$/, "");

  const now = new Date();

  const extraPublicRoutes = ["/mentors", "/library", "/login"] as const;
  const uniquePaths = Array.from(
    new Set(["/", ...ALL_CANONICAL_ROUTES, ...extraPublicRoutes])
  ).filter((p) => p !== "/dang-nhap"); // `/login` is the canonical auth page

  return uniquePaths.map((path) => ({
    url: path === "/" ? baseUrl : `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency:
      path === "/" || path === "/sanh-don" || path === "/check-turnitin"
        ? "daily"
        : "weekly",
    priority:
      path === "/"
        ? 1.0
        : path === "/sanh-don" ||
            path === "/check-turnitin" ||
            path === "/bieu-phi" ||
            path === "/policies"
          ? 0.9
          : 0.8,
  }));
}
