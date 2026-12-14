import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import LanguageSelector from "@/components/LanguageSelector";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: `${BRAND.name} Home - Global Logistics and International Shipping`,
  description: BRAND.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${jakarta.className} min-h-screen flex flex-col antialiased bg-white text-neutral-900`}
      >
        <div className="flex-1 flex flex-col">{children}</div>
        <LanguageSelector />
      </body>
    </html>
  );
}
