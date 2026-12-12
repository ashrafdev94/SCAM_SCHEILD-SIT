import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";

import { AuthProvider } from "@/components/providers/auth-provider";
import { PWAProvider } from "@/components/providers/pwa-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ScamShield AI — Think Before You Trust. Verify Before You Act.",
    template: "%s · ScamShield AI",
  },
  description:
    "ScamShield AI detects suspicious messages, scam calls and dangerous links with explainable machine learning, rule-based threat intelligence and a central risk engine.",
  keywords: ["scam detection", "UPI fraud", "phishing", "OTP theft", "cybersecurity India"],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ScamShield AI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#060b18" },
    { media: "(prefers-color-scheme: light)", color: "#f5f8fc" },
  ],
};

const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem('scamshield-theme');
    var theme = stored === 'light' ? 'light' : 'dark';
    if (theme === 'dark') document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = theme;
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans">
        <ThemeProvider>
          <PWAProvider>
            <AuthProvider>
              {children}
              <Toaster position="top-right" closeButton richColors />
            </AuthProvider>
          </PWAProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
