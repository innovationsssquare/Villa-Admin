import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { NextuiProviderWrapper } from "./providers";
import { ToastProvider } from "@/components/ui/toast-provider";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/lib/Redux/provider";
import KeepAlive from "@/components/Logincomponents/Keepalive";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "The Villa Camp | Dashboard",
  description: "Thevillacamp - Dashboard & Financial Settlements",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <Providers>
      <html lang="en" suppressHydrationWarning>
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
          <ToastProvider>
            <NextuiProviderWrapper>
              <KeepAlive/>
              {children}
              <Toaster richColors position="top-right" />
            </NextuiProviderWrapper>
          </ToastProvider>
        </body>
      </html>
    </Providers>
  );
}
