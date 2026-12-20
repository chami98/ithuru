import type { Viewport } from "next";
import { BRAND } from "@/lib/brand";

export const viewport: Viewport = { themeColor: BRAND.night };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
