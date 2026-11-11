"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logout } from "@/server/actions";

const LINKS = [
  ["/painel", "Painel"],
  ["/usinas", "Usinas"],
  ["/unidades", "Unidades"],
  ["/clientes", "Clientes"],
  ["/faturas", "Faturas"],
  ["/cobrancas", "Cobranças"],
  ["/regras", "Regras"],
  ["/relatorios", "Relatórios"],
  ["/negocios", "Negócios"],
  ["/tarefas", "Tarefas"],
  ["/chamados", "Chamados"],
  ["/automacoes", "Automações"],
  ["/inbox", "Inbox"],
  ["/configuracoes", "Configurações"],
] as const;

export function Shell({ name, role, unread, children }: { name: string; role: string; unread: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = role === "cliente" ? LINKS.filter(([href]) => ["/painel", "/cobrancas", "/faturas", "/usinas"].includes(href)) : LINKS;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className={`${open ? "block" : "hidden"} border-b border-white/10 bg-pine text-sand md:block`}>
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#1f6b45] text-lg">☀</span>
          <div>
            <p className="text-sm font-semibold tracking-wide">Cruz Energy</p>
            <p className="text-xs text-[#d5e7dc]">Geração compartilhada</p>
          </div>
        </div>
        <nav className="space-y-1 px-3 pb-6">
          {links.map(([href, label]) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={`block rounded-xl px-3 py-2 text-sm ${active ? "bg-white/15 font-semibold" : "text-[#d7e6de] hover:bg-white/10"}`}>
                {label}
                {href === "/inbox" && unread > 0 ? <span className="ml-2 rounded-full bg-amber px-1.5 text-xs text-white">{unread}</span> : null}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-paper/80 px-4 py-3 backdrop-blur md:px-8">
          <button className="rounded-full border border-line px-3 py-1 text-sm md:hidden" onClick={() => setOpen((value) => !value)} type="button">Menu</button>
          <form action="/busca" className="hidden flex-1 md:block">
            <input name="q" placeholder="Buscar clientes, usinas, cobranças…" className="w-full max-w-md rounded-full border border-line bg-sand px-4 py-2 text-sm outline-none" />
          </form>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/painel" className="text-muted">Notificações</Link>
            <div className="text-right">
              <p className="font-semibold text-pine">{name}</p>
              <p className="text-xs uppercase tracking-wide text-muted">{role}</p>
            </div>
            <form action={logout}><button className="rounded-full border border-line px-3 py-1" type="submit">Sair</button></form>
          </div>
        </header>
        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
