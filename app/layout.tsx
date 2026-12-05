import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KadConfig",
  description: "Comptes VPN gratuits SSH, V2Ray, Trojan, Shadowsocks, WireGuard et OpenVPN, sans inscription.",
  manifest: "/manifest.json",
};

// Le viewport doit être un export séparé (Next.js) : dans metadata il était ignoré,
// donc la page servie n'avait pas viewport-fit=cover.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
