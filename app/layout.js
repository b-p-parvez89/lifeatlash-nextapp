import "./globals.css";
import logo from "../logo.png";
export const metadata = {
  title: { default: "LifeAtlas — Explore the Living World", template: "%s | LifeAtlas" },
  description: "Discover plants, animals and biodiversity with source-linked species records.",
  icons: { icon: logo.src, shortcut: logo.src, apple: logo.src },
};
export default function RootLayout({ children }) { return <html lang="en"><body>{children}</body></html>; }
