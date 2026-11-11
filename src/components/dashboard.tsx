"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Filter, GripVertical, LayoutGrid, List, MoreHorizontal, Plus, Settings } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { plantMarkers } from "@/domain/city-centers";
import { PlantMap } from "@/components/map";

export type DashPlant = {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number | null;
  lng: number | null;
  approximateStored?: boolean;
  plan: string;
  powerKwp: number;
  production1d: number;
  production12m: number;
  status: string;
  photoUrl: string | null;
};

const STATUS = [
  { key: "normal", label: "Normal", color: "#22c55e" },
  { key: "offline", label: "Offline", color: "#f5b301" },
  { key: "parcialmente_offline", label: "Parcialmente Offline", color: "#3b82f6" },
  { key: "alarme", label: "Alarme", color: "#ef4444" },
  { key: "sem_comunicacao", label: "Sem Comunicação", color: "#f7a8a0" },
] as const;

function bucket(status: string) {
  if (status === "aguardando_integracao") return "sem_comunicacao";
  return status;
}

function powerPill(kwp: number) {
  if (kwp >= 1000) return `${(kwp / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MWp`;
  return `${kwp.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kWp`;
}

function productionLabel(kwh: number) {
  if (kwh >= 1000) return `${(kwh / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MWh`;
  return `${kwh.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kWh`;
}

export function DashboardHome({
  plants,
  powerMwp,
  todayMwh,
  totalKwh,
  trees,
  co2Tonnes,
  km,
  views,
}: {
  plants: DashPlant[];
  powerMwp: number;
  todayMwh: number;
  totalKwh: number;
  trees: number;
  co2Tonnes: number;
  km: number;
  views: string[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState<"lista" | "cartoes">("lista");
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState(false);
  const [goals, setGoals] = useState(false);
  const pageSize = mode === "lista" ? 4 : 2;
  const filtered = useMemo(
    () => plants.filter((plant) => (!status || bucket(plant.status) === status) && (!query || `${plant.name} ${plant.city}`.toLowerCase().includes(query.toLowerCase()))),
    [plants, query, status],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const slice = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const counts = STATUS.map((item) => ({ ...item, value: plants.filter((plant) => bucket(plant.status) === item.key).length }));
  const total = plants.length || 1;
  const points = plantMarkers(plants.map((plant) => ({
    id: plant.id,
    name: plant.name,
    city: plant.city,
    latitude: plant.lat,
    longitude: plant.lng,
    href: `/usinas/${plant.id}`,
    approximateStored: plant.approximateStored,
  })));
  const num = (value: number, digits = 2) => value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select className="h-8 rounded-md border border-border bg-card px-2 text-xs" defaultValue={views[0] || "Vendas"}>
          {(views.length ? views : ["Vendas"]).map((view) => <option key={view}>{view}</option>)}
        </select>
        <div className="flex flex-wrap items-center gap-2">
          <details className="relative">
            <summary className="flex h-8 cursor-pointer list-none items-center gap-1 rounded-md border border-border bg-card px-2 text-xs"><Filter size={13} /> {status ? 1 : 0}</summary>
            <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg border border-border bg-popover p-2 text-xs shadow-lg">
              <button type="button" className="block w-full rounded px-2 py-1 text-left hover:bg-secondary" onClick={() => { setStatus(""); setPage(0); }}>Todos</button>
              {STATUS.map((item) => (
                <button key={item.key} type="button" className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-secondary" onClick={() => { setStatus(item.key); setPage(0); }}>
                  <i className="h-2 w-2 rounded-full" style={{ background: item.color }} /> {item.label}
                </button>
              ))}
            </div>
          </details>
          <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs" onClick={() => setGoals((value) => !value)}><Settings size={13} /> Gerenciar Metas</button>
          <Link href="/configuracoes" className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs">Adicionar cartão</Link>
          <Link href="/configuracoes" className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs"><Settings size={13} /> Configurações</Link>
        </div>
      </div>
      {goals ? <p className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted">As metas mensais de cada usina ficam nas 12 estimativas do cadastro.</p> : null}
      <div className="grid gap-3 xl:grid-cols-3">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h1 className="text-base font-bold">Status das Usinas</h1>
            <span className="flex gap-1 text-muted"><GripVertical size={14} /><MoreHorizontal size={14} /></span>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative h-36 w-36 shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={counts} dataKey="value" innerRadius={46} outerRadius={62} stroke="none" startAngle={90} endAngle={-270}>
                    {counts.map((item) => <Cell key={item.key} fill={item.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div><p className="text-3xl font-bold leading-none">{plants.length}</p><p className="text-[11px] text-muted">Usinas</p></div>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
              {counts.map((item) => (
                <li key={item.key} className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                  <span className="flex-1 truncate">{item.label}</span>
                  <b>{item.value}</b>
                  <span className="w-10 text-right text-muted">{Math.round((item.value / total) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-base font-bold">Potência</h2>
          <ul className="mt-4 space-y-4 text-sm">
            <li className="flex items-center gap-3"><img src="/images/gdash/battery.webp" alt="" className="h-8 w-8 object-contain" /><span className="flex-1">Potência Acumulada</span><b>{num(powerMwp, 1)} MWp</b></li>
            <li className="flex items-center gap-3"><img src="/images/gdash/sun.webp" alt="" className="h-8 w-8 object-contain" /><span className="flex-1">Produção Hoje</span><b>{num(todayMwh, 1)} MWh</b></li>
            <li className="flex items-center gap-3"><img src="/images/gdash/consumed-energy.webp" alt="" className="h-8 w-8 object-contain" /><span className="flex-1">Produção Total</span><b>{productionLabel(totalKwh)}</b></li>
          </ul>
        </section>
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-base font-bold">Sustentabilidade</h2>
          <ul className="mt-4 space-y-4 text-sm">
            <li className="flex items-center gap-3"><img src="/images/gdash/tree.webp" alt="" className="h-8 w-8 object-contain" /><span className="flex-1">Árvores Plantadas</span><b>{num(trees)} un</b></li>
            <li className="flex items-center gap-3"><img src="/images/gdash/co2.webp" alt="" className="h-8 w-8 object-contain" /><span className="flex-1">CO2 Evitado</span><b>{num(co2Tonnes)} tCO2e</b></li>
            <li className="flex items-center gap-3"><img src="/images/gdash/car.webp" alt="" className="h-8 w-8 object-contain" /><span className="flex-1">Km rodados</span><b>{num(km)} km</b></li>
          </ul>
        </section>
      </div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-lg border border-border bg-card p-3">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Busque suas usinas..." className="h-8 min-w-[180px] flex-1 rounded-md border border-border bg-background px-2 text-xs outline-none" />
            <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2 text-xs"><Filter size={13} /> Filtro</span>
            <div className="relative">
              <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md bg-brand px-3 text-xs font-bold text-white" onClick={() => setMenu((value) => !value)}>
                <Plus size={13} /> Adicionar usina
              </button>
              {menu ? (
                <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-border bg-popover p-1 text-xs shadow-lg">
                  <Link className="block rounded px-2 py-1.5 hover:bg-secondary" href="/usinas/nova">Cadastrar usina</Link>
                  <Link className="block rounded px-2 py-1.5 hover:bg-secondary" href="/usinas">Importar do portal</Link>
                </div>
              ) : null}
            </div>
            <div className="ml-auto flex gap-1">
              <button type="button" aria-label="Lista" className={`grid h-8 w-8 place-items-center rounded-md border border-border ${mode === "lista" ? "bg-secondary" : ""}`} onClick={() => { setMode("lista"); setPage(0); }}><List size={14} /></button>
              <button type="button" aria-label="Cartões" className={`grid h-8 w-8 place-items-center rounded-md border border-border ${mode === "cartoes" ? "bg-secondary" : ""}`} onClick={() => { setMode("cartoes"); setPage(0); }}><LayoutGrid size={14} /></button>
            </div>
          </div>
          {mode === "lista" ? (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th></th><th>Foto</th><th>Nome</th><th>Localização</th><th>Plano</th><th>Potência</th><th>Produção</th></tr></thead>
                <tbody>
                  {slice.map((plant) => (
                    <tr key={plant.id}>
                      <td><input type="checkbox" /></td>
                      <td><img src={plant.photoUrl || "/images/gdash/plant-without-photo.webp"} alt="" className="h-10 w-14 rounded object-cover" /></td>
                      <td><Link className="font-bold" href={`/usinas/${plant.id}`}>{plant.name}</Link></td>
                      <td>{plant.city}</td>
                      <td><span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand">{plant.plan}</span></td>
                      <td><span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold dark:bg-zinc-700">{powerPill(plant.powerKwp)}</span></td>
                      <td>{productionLabel(plant.production1d)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {slice.map((plant) => (
                <Link key={plant.id} href={`/usinas/${plant.id}`} className="overflow-hidden rounded-lg border border-border">
                  <img src={plant.photoUrl || "/images/gdash/plant-without-photo.webp"} alt="" className="h-36 w-full object-cover" />
                  <div className="p-3">
                    <p className="font-bold">{plant.name}</p>
                    <p className="text-xs text-muted">{plant.city}{plant.state ? ` - ${plant.state}` : ""}</p>
                    {plant.status !== "normal" ? <p className="mt-1 text-xs font-bold text-orange-500">Sem comunicação</p> : null}
                  </div>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-3 flex items-center justify-center gap-1 text-xs">
            <button type="button" className="grid h-7 w-7 place-items-center rounded border border-border" onClick={() => setPage((value) => Math.max(0, Math.min(value, pages - 1) - 1))}><ChevronLeft size={14} /></button>
            {Array.from({ length: pages }, (_, index) => (
              <button key={index} type="button" className={`h-7 min-w-7 rounded border px-2 ${index === safePage ? "border-brand text-brand" : "border-border"}`} onClick={() => setPage(index)}>{index + 1}</button>
            ))}
            <button type="button" className="grid h-7 w-7 place-items-center rounded border border-border" onClick={() => setPage((value) => Math.min(pages - 1, value + 1))}><ChevronRight size={14} /></button>
          </div>
        </section>
        <PlantMap points={points} className="h-[460px]" />
      </div>
    </div>
  );
}
