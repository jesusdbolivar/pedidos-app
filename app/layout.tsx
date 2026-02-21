import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { LoadingIndicator } from "@/components/layout/loading-indicator";
import { CryptoPolyfill } from "@/components/utils/crypto-polyfill";
import { DonationBanner } from '@/components/layout/donation-banner'

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Sistema de Gestión de Pedidos",
  description: "SaaS multitenant para gestión de pedidos personalizables",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen`}
      >
        <CryptoPolyfill />
        <div className="w-full px-4 sm:px-0">
          <div className="max-w-7xl mx-auto">
            <DonationBanner defaultText={"Si quieres apoyar a que el proyecto continue puedes realizar tu donacion a la siguiente llave Bre-B: @jdbn09"} />
          </div>
        </div>
        <LoadingIndicator />
        <div className="flex-1">
          {children}
        </div>
        <Toaster />
      </body>
    </html>
  );
}
