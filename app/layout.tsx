// PASO 5 - Guard para error de metricas en dev
// Depende de: /workspaces/devcontainers/pedidos-app/app/globals.css
// Es importado por: /workspaces/devcontainers/pedidos-app/app/**

import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { LoadingIndicator } from "@/components/layout/loading-indicator";
import { CryptoPolyfill } from "@/components/utils/crypto-polyfill";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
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
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen`}
        suppressHydrationWarning
      >
        {process.env.NODE_ENV === "development" ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){
  if (typeof window === 'undefined' || !window.performance || typeof window.performance.measure !== 'function') return;
  var originalMeasure = window.performance.measure.bind(window.performance);
  window.performance.measure = function() {
    try {
      return originalMeasure.apply(window.performance, arguments);
    } catch (error) {
      var message = error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
      if (message.includes('cannot have a negative time stamp')) {
        return;
      }
      throw error;
    }
  };
})();`,
            }}
          />
        ) : null}
        <CryptoPolyfill />
        {/* Donation banner is shown only inside the dashboard layout */}
        <LoadingIndicator />
        <div className="flex-1">
          {children}
        </div>
        <Toaster />
      </body>
    </html>
  );
}
