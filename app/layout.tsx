import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NotificationProvider } from "@/components/ui/NotificationProvider";

export const metadata: Metadata = {
  title: "Inspeksi APAR",
  description: "Sistem Inspeksi Alat Pemadam Api Ringan — EHS Management",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Inspeksi APAR",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#4ECDC4",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="h-full" data-scroll-behavior="smooth">
      <body className="h-full bg-slate-900/5 antialiased flex justify-center">
        {/* Mobile Device Frame Container (Model Device HP) */}
        <div className="w-full max-w-md min-h-screen bg-surface flex flex-col relative shadow-xl border-x border-border/30">
          <NotificationProvider>{children}</NotificationProvider>
        </div>
      </body>
    </html>
  );
}
