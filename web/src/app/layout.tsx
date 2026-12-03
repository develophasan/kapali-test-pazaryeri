import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const sans = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist-sans" });
const mono = Geist_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: "TestKampı — Google Play kapalı test altyapısı", template: "%s · TestKampı" },
  description: "12 gerçek tester, 14 gün, gerçek cihazlar. Google Play üretim erişimi için kapalı testini ölçülebilir şekilde tamamla.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="dark">
      <body className={`${sans.variable} ${mono.variable} min-h-screen font-sans text-[14px] antialiased`}>{children}</body>
    </html>
  );
}
