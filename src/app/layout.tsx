import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cruz Energy",
  description: "Operação de geração compartilhada da Cruz Energy: usinas, faturas da Equatorial Goiás e cobranças.",
};

export const dynamic = "force-dynamic";

const themeBoot = `try{var t=localStorage.getItem("ce-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
