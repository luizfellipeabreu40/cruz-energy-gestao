"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Blocks,
  Briefcase,
  CheckSquare,
  ChevronRight,
  CircleHelp,
  House,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  List,
  LogOut,
  Map,
  Monitor,
  Moon,
  PanelLeft,
  Phone,
  Plus,
  Search,
  Settings,
  Sparkles,
  SunMedium,
  Ticket,
  UserRound,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { logout } from "@/server/actions";
import { CruzMark } from "@/components/brand";

type Theme = "light" | "dark" | "system";

const RAIL = [
  { href: "/painel", icon: LayoutDashboard, label: "Dashboard", match: ["/painel"] },
  { href: "/inbox", icon: Inbox, label: "Caixa de Entrada", match: ["/inbox"] },
  { href: "/integracoes", icon: Blocks, label: "Integrações", match: ["/integracoes"] },
  { href: "/usinas", icon: SunMedium, label: "Usinas", match: ["/usinas"] },
  { href: "/usinas/mapa", icon: Map, label: "Mapa", match: ["/usinas/mapa"] },
  { href: "/unidades", icon: House, label: "Unidades consumidoras", match: ["/unidades", "/faturas"] },
  { href: "/clientes", icon: Users, label: "Clientes", match: ["/clientes", "/contratos"] },
  { href: "/cobrancas", icon: Wallet, label: "Cobranças", match: ["/cobrancas"] },
  { href: "/automacoes", icon: Zap, label: "Automações", match: ["/automacoes"] },
  { href: "/negocios", icon: Briefcase, label: "Negócios", match: ["/negocios"] },
  { href: "/tarefas", icon: CheckSquare, label: "Atividades", match: ["/tarefas"] },
  { href: "/chamados", icon: Ticket, label: "Chamados", match: ["/chamados"] },
] as const;

function sectionOf(path: string) {
  if (path.startsWith("/unidades") || path.startsWith("/faturas")) return "ucs";
  if (path.startsWith("/clientes") || path.startsWith("/contratos")) return "customers";
  if (path.startsWith("/cobrancas")) return "billings";
  if (path.startsWith("/regras") || path.startsWith("/configuracoes")) return "settings";
  if (/^\/usinas\/(?!nova|mapa)[^/]+/.test(path)) return "plant";
  return null;
}

const MENUS: Record<string, { href: string; label: string }[]> = {
  ucs: [
    { href: "/unidades/painel", label: "Dashboard" },
    { href: "/unidades", label: "Unidades consumidoras" },
    { href: "/unidades/distribuicao", label: "Distribuição" },
    { href: "/clientes/segmentos", label: "Segmentos" },
    { href: "/faturas", label: "Faturas" },
    { href: "/unidades/mapa", label: "Mapa das UCs" },
  ],
  customers: [
    { href: "/clientes", label: "Clientes" },
    { href: "/contratos", label: "Contratos" },
    { href: "/clientes/segmentos", label: "Segmentos" },
  ],
  billings: [
    { href: "/cobrancas", label: "Cobranças" },
    { href: "/cobrancas/links", label: "Links" },
    { href: "/cobrancas/notas", label: "Notas fiscais" },
  ],
  settings: [
    { href: "/configuracoes#conta", label: "Minha conta" },
    { href: "/configuracoes#perfil", label: "My profile" },
    { href: "/configuracoes#notificacoes", label: "Notificações" },
    { href: "/configuracoes#conta", label: "Account" },
    { href: "/regras", label: "Regras" },
    { href: "/configuracoes#usuarios", label: "Users" },
    { href: "/configuracoes#permissoes", label: "Permissions" },
    { href: "/configuracoes#propriedades", label: "Properties" },
    { href: "/configuracoes#email", label: "Email" },
    { href: "/configuracoes#rewards", label: "Rewards" },
    { href: "/configuracoes#exportar", label: "Export/Import" },
    { href: "/configuracoes#api", label: "API Keys" },
    { href: "/configuracoes#lixeira", label: "Itens deletados" },
  ],
  plant: [
    { href: "?aba=visao", label: "Overview" },
    { href: "?aba=atual", label: "Current" },
    { href: "?aba=dispositivos", label: "Devices" },
    { href: "?aba=timeline", label: "Timeline" },
    { href: "?aba=clientes", label: "Customers" },
    { href: "?aba=ucs", label: "Unidades consumidoras" },
    { href: "?aba=distribuicao", label: "Distribuição" },
    { href: "?aba=faturas", label: "Bills" },
    { href: "?aba=cobrancas", label: "Cobranças" },
    { href: "?aba=chamados", label: "Tickets" },
    { href: "?aba=regras", label: "Regras" },
    { href: "?aba=info", label: "Information" },
  ],
};

function crumbs(path: string): string[] {
  if (path.startsWith("/usinas/mapa")) return ["Plants", "Map"];
  if (path.startsWith("/usinas")) return ["Plants", "Overview"];
  if (path.startsWith("/faturas")) return ["Bills"];
  if (path.startsWith("/unidades")) return ["Consumer units"];
  if (path.startsWith("/clientes")) return ["Customers"];
  if (path.startsWith("/cobrancas")) return ["Billings"];
  if (path.startsWith("/regras")) return ["Settings", "Rules"];
  if (path.startsWith("/configuracoes")) return ["Settings"];
  if (path.startsWith("/automacoes")) return ["Automations", "List"];
  if (path.startsWith("/negocios")) return ["Deals"];
  if (path.startsWith("/integracoes")) return ["Integrations"];
  if (path.startsWith("/painel")) return ["Dashboard"];
  if (path.startsWith("/inbox")) return ["Inbox"];
  if (path.startsWith("/tarefas")) return ["Atividades"];
  if (path.startsWith("/chamados")) return ["Tickets"];
  return ["Cruz Energy"];
}

function applyTheme(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function Shell({ name, role, email, unread, children }: { name: string; role: string; email?: string; unread: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const section = sectionOf(pathname);
  const [open, setOpen] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hello, setHello] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = (localStorage.getItem("ce-theme") as Theme | null) || "dark";
    setTheme(stored);
    applyTheme(stored);
    if (!sessionStorage.getItem("ce-hello")) setHello(true);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const chooseTheme = (next: Theme) => {
    setTheme(next);
    localStorage.setItem("ce-theme", next);
    applyTheme(next);
    setThemeOpen(false);
  };

  const menu = section ? MENUS[section] : null;
  const trail = crumbs(pathname);
  const visibleRail = role === "cliente" ? RAIL.filter((item) => ["/painel", "/usinas", "/faturas", "/cobrancas"].some((href) => item.match.includes(href as never))) : RAIL;

  return (
    <div className="flex h-screen flex-col bg-canvas text-foreground">
      <div className="flex min-h-0 flex-1">
        {open && !menu ? null : <aside className="flex w-11 shrink-0 flex-col items-center border-r border-border bg-[hsl(var(--sidebar-background))] py-2">
          <Link href="/painel" className="mb-2" title="Cruz Energy"><CruzMark className="h-7 w-7 text-sm" /></Link>
          <nav className="flex flex-1 flex-col items-center gap-1">
            {visibleRail.map((item) => {
              const on = item.href === "/usinas/mapa"
                ? pathname.startsWith("/usinas/mapa")
                : item.href === "/usinas"
                  ? pathname.startsWith("/usinas") && !pathname.startsWith("/usinas/mapa")
                  : item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} title={item.label} className={`grid h-8 w-8 place-items-center rounded-md ${on ? "bg-brand text-white" : "text-slate-500 hover:bg-secondary dark:text-zinc-400"}`}>
                  <Icon size={16} />
                </Link>
              );
            })}
          </nav>
          <Link href="/configuracoes" title="Configurações" className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-secondary"><Settings size={16} /></Link>
        </aside>}

        {open && menu ? (
          <aside className="flex w-[196px] shrink-0 flex-col border-r border-border bg-[hsl(var(--sidebar-background))]">
            <div className="flex h-10 items-center justify-between px-3">
              <p className="truncate text-xs font-bold">{section === "plant" ? "Minha usina" : section === "settings" ? "Settings" : section === "ucs" ? "Unidades" : section === "customers" ? "Customers" : "Billings"}</p>
              <button type="button" className="text-muted" onClick={() => setOpen(false)} aria-label="Toggle sidebar"><PanelLeft size={14} /></button>
            </div>
            <nav className="flex flex-col gap-0.5 px-2 pb-3 text-[13px]">
              {menu.map((item) => {
                const href = item.href.startsWith("?") ? `${pathname.split("?")[0]}${item.href}` : item.href;
                const active = item.href.startsWith("?") ? false : pathname === item.href || (item.href !== "/unidades" && item.href !== "/clientes" && item.href !== "/cobrancas" && pathname.startsWith(item.href));
                const exact = pathname === item.href.split("#")[0];
                return (
                  <Link key={item.label + item.href} href={href} className={`truncate rounded-md px-2 py-1.5 ${exact || active ? "bg-brand font-bold text-white" : "text-foreground hover:bg-secondary"}`}>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        ) : null}

        {open && !menu ? (
          <aside className="flex w-[210px] shrink-0 flex-col border-r border-border bg-[hsl(var(--sidebar-background))] text-[13px]">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2">
              <CruzMark className="h-7 w-7 text-sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">Cruz Energy</p>
                <p className="truncate text-[10px] text-muted">Monitoramento Solar</p>
              </div>
            </div>
            <p className="px-3 pt-3 text-[11px] text-muted">Ask AI</p>
            <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wide text-muted">Favoritos</p>
            <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wide text-muted">Plataforma</p>
            <nav className="flex flex-col gap-0.5 px-2">
              {visibleRail.filter((item) => item.href !== "/usinas/mapa").map((item) => {
                const Icon = item.icon;
                const on = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link key={item.href} href={item.href} className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${on ? "bg-brand font-bold text-white" : "hover:bg-secondary"}`}>
                    <Icon size={14} /> {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto space-y-1 px-3 py-3 text-xs text-muted">
              <Link href="/configuracoes#rewards" className="block">Recompensas</Link>
              <Link href="/configuracoes#usuarios" className="block">Convidar usuários</Link>
              <Link href="/configuracoes" className="block">Ajuda</Link>
              <p className="pt-2 text-[10px] font-bold text-foreground">Cruz Energy</p>
            </div>
          </aside>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="bg-banner px-4 py-1 text-center text-[11px] text-white">
            Um boleto foi gerado para sua assinatura. Efetue o pagamento para continuar utilizando a Cruz Energy.
          </div>
          <header className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-card px-2">
            <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-secondary" aria-label="Toggle sidebar" onClick={() => setOpen((value) => !value)}>
              <PanelLeft size={16} />
            </button>
            <nav className="hidden items-center gap-1 text-xs text-muted sm:flex">
              {trail.map((item, index) => (
                <span key={item} className="flex items-center gap-1">
                  {index > 0 ? <ChevronRight size={12} /> : null}
                  {index === trail.length - 1 ? <h1 className="text-xs font-bold text-foreground">{item}</h1> : <span>{item}</span>}
                </span>
              ))}
            </nav>
            <form action="/busca" className="mx-auto hidden max-w-md flex-1 md:block">
              <label className="flex h-7 items-center gap-2 rounded-md border border-border bg-canvas px-2 text-xs text-muted">
                <Search size={13} />
                <input name="q" placeholder="Pesquisar..." className="w-full bg-transparent outline-none" />
                <kbd className="shrink-0 rounded border border-border px-1 text-[10px] whitespace-nowrap">Ctrl+K</kbd>
              </label>
            </form>
            <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-violet-500" title="Ask AI" onClick={() => setSearchOpen(true)}><Sparkles size={15} /></button>
            <div className="relative">
              <button type="button" className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-xs font-bold" onClick={() => { setCreateOpen((v) => !v); setUserOpen(false); }}>
                <Plus size={13} /> Criar
              </button>
              {createOpen ? (
                <div className="absolute right-0 z-40 mt-1 w-44 rounded-lg border border-border bg-popover p-1 text-xs shadow-lg">
                  <Link className="block rounded px-2 py-1.5 hover:bg-secondary" href="/negocios" onClick={() => setCreateOpen(false)}>Create deal</Link>
                  <Link className="block rounded px-2 py-1.5 hover:bg-secondary" href="/negocios/politicas" onClick={() => setCreateOpen(false)}>Create product</Link>
                  <Link className="block rounded px-2 py-1.5 hover:bg-secondary" href="/chamados" onClick={() => setCreateOpen(false)}>Create ticket</Link>
                  <Link className="block rounded px-2 py-1.5 hover:bg-secondary" href="/tarefas" onClick={() => setCreateOpen(false)}>Create task</Link>
                </div>
              ) : null}
            </div>
            <a className="hidden text-muted sm:grid" href="tel:+556200000000" aria-label="Telefone"><Phone size={15} /></a>
            <Link href="/inbox" className="relative hidden items-center gap-1 text-xs text-muted sm:flex" aria-label="Notificações">
              <Bell size={15} /> Notificações
              {unread > 0 ? <span className="rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{unread}</span> : null}
            </Link>
            <Link href="/configuracoes" className="hidden items-center gap-1 text-xs text-muted sm:flex"><CircleHelp size={14} /> Ajuda</Link>
            <div className="relative">
              <button type="button" className="grid h-7 w-7 place-items-center rounded-full bg-slate-800 text-[11px] font-bold text-white" onClick={() => { setUserOpen((v) => !v); setCreateOpen(false); }}>
                {name.trim().charAt(0).toUpperCase() || "C"}
              </button>
              {userOpen ? (
                <div className="absolute right-0 z-40 mt-1 w-56 rounded-lg border border-border bg-popover p-1 text-xs shadow-lg">
                  <div className="border-b border-border px-2 py-2">
                    <p className="truncate font-bold">{name}</p>
                    <p className="text-[10px] uppercase text-muted">{role}</p>
                    {email ? <p className="truncate text-[10px] text-muted">{email}</p> : null}
                  </div>
                  <Link className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary" href="/configuracoes#perfil"><UserRound size={13} /> My profile</Link>
                  <Link className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary" href="/configuracoes"><Settings size={13} /> Settings</Link>
                  <Link className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary" href="/configuracoes#conta"><List size={13} /> Subscription</Link>
                  <Link className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary" href="/configuracoes#rewards"><LifeBuoy size={13} /> Rewards</Link>
                  <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary" onClick={() => setThemeOpen((v) => !v)}>
                    <Monitor size={13} /> Theme
                  </button>
                  {themeOpen ? (
                    <div className="ml-4 border-l border-border pl-2">
                      <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-secondary" onClick={() => chooseTheme("light")}><SunMedium size={12} /> Light {theme === "light" ? "✓" : ""}</button>
                      <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-secondary" onClick={() => chooseTheme("dark")}><Moon size={12} /> Dark {theme === "dark" ? "✓" : ""}</button>
                      <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-secondary" onClick={() => chooseTheme("system")}><Monitor size={12} /> System {theme === "system" ? "✓" : ""}</button>
                    </div>
                  ) : null}
                  <form action={logout}>
                    <button className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary" type="submit"><LogOut size={13} /> Log out</button>
                  </form>
                </div>
              ) : null}
            </div>
          </header>
          <main className="min-h-0 flex-1 overflow-auto bg-canvas p-4">{children}</main>
        </div>
      </div>

      {hello ? (
        <button
          type="button"
          className="fixed bottom-4 left-16 z-40 rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white shadow"
          onClick={() => { setHello(false); sessionStorage.setItem("ce-hello", "1"); }}
        >
          Seja bem-vindo(a)!
        </button>
      ) : null}

      {searchOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-start bg-black/40 px-4 pt-24" onClick={() => setSearchOpen(false)}>
          <form action="/busca" className="w-full max-w-lg rounded-lg border border-border bg-popover p-3 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <p className="mb-2 text-xs font-bold">Search</p>
            <input autoFocus name="q" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search..." className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-none" />
            <div className="mt-2 flex justify-end"><button className="h-8 rounded-md bg-brand px-3 text-xs font-bold text-white" type="submit">Buscar</button></div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
