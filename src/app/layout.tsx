import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });

export const metadata: Metadata = {
  title: "Cruz Energy",
  description: "Operação de geração compartilhada da Cruz Energy: usinas, faturas da Equatorial Goiás e cobranças.",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={`${outfit.variable} antialiased`}>{children}</body>
    </html>
  );
}
