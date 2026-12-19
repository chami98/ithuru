import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { RegisterWorker } from "@/components/register-worker";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display-face" });

export const metadata: Metadata = {
  title: { default: "Ithuru", template: "%s · Ithuru" },
  description: "Know how much you can safely spend today.",
  icons: { icon: "/icons/192.png", apple: "/icons/apple.png" },
  appleWebApp: { capable: true, title: "Ithuru" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: BRAND.teal };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${display.variable}`}>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <RegisterWorker />
        </ThemeProvider>
      </body>
    </html>
  );
}
