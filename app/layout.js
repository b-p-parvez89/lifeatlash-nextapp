import "./globals.css";
import logo from "../logo.png";
import { siteUrl } from "@/lib/site-config";

const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

export const metadata = {
  title: { default: "LifeAtlas — Explore the Living World", template: "%s | LifeAtlas" },
  description: "Discover plants, animals and biodiversity with source-linked species records.",
  metadataBase: siteUrl,
  applicationName: "LifeAtlas",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "LifeAtlas",
    title: "LifeAtlas — Explore the Living World",
    description: "Discover plants, animals and biodiversity with source-linked species records.",
    url: "/",
    images: [{ url: logo.src, alt: "LifeAtlas" }],
  },
  twitter: {
    card: "summary",
    title: "LifeAtlas — Explore the Living World",
    description: "Discover plants, animals and biodiversity with source-linked species records.",
    images: [logo.src],
  },
  ...(adsenseClient ? { other: { "google-adsense-account": adsenseClient } } : {}),
  icons: { icon: logo.src, shortcut: logo.src, apple: logo.src },
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
