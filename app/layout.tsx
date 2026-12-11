import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://maestroshifu.shop"),
  title: {
    default: "Shifu Club ✳ | Tienda Oficial",
    template: "%s | Shifu Club",
  },
  applicationName: "Shifu Club",
  description:
    "Merch oficial de Maestro Shifu. Camisetas, gorras, hoodies, accesorios y ebooks. Fans para fans.",
  icons: {
    icon: [{ url: "/favicon.ico", type: "image/x-icon" }, { url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "Shifu Club",
    title: "Shifu Club ✳ | Tienda Oficial",
    description:
      "Merch oficial de Maestro Shifu. Camisetas, gorras, hoodies, accesorios y ebooks. Fans para fans.",
    url: "https://maestroshifu.shop",
  },
  twitter: {
    card: "summary",
    title: "Shifu Club ✳ | Tienda Oficial",
    description:
      "Merch oficial de Maestro Shifu. Camisetas, gorras, hoodies, accesorios y ebooks. Fans para fans.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
