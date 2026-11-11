import Link from "next/link";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { Check, Download, Filter, MoreHorizontal, Plus, WifiOff, X } from "lucide-react";
import { Avatar, Delta } from "@/components/ui";
import { db } from "@/db";
import { plantGenerations, plants, users } from "@/db/schema";
import { periodChange } from "@/domain/generation";
import { PLANT_STATUS_LABEL } from "@/domain/labels";
import { readSession } from "@/lib/session";
import { syncNow } from "@/server/actions";
import { bulkPlants, importPortalPlants } from "@/server/record";

const STATUS_ORDER = ["normal", "offline", "parcialmente_offline", "alarme", "sem_comunicacao", "aguardando_integracao"] as const;

function statusIcon(status: string) {
  if (status === "normal") return <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white"><Check size={14} /></span>;
  if (status === "sem_comunicacao") return <span className="grid h-6 w-6 place-items-center rounded-full bg-[#f4857f] text-white"><WifiOff size={13} /></span>;
  if (status === "alarme") return <span className="grid h-6 w-6 place-items-center rounded-full bg-red-500 text-white"><X size={13} /></span>;
  if (status === "offline" || status === "parcialmente_offline") return <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-400 text-white"><WifiOff size={13} /></span>;
  return <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-300 text-white"><X size={13} /></span>;
}

export default async function UsinasPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNull(plants.deletedAt)));
  const people = await db().select().from(users).where(eq(users.organizationId, session!.organizationId));
  const visible = rows.filter((plant) => !plant.mergedIntoId);
  const generation = visible.length
    ? await db().select().from(plantGenerations).where(inArray(plantGenerations.plantId, visible.map((plant) => plant.id)))
    : [];
  const filtered = visible.filter((plant) => (!status || plant.status === status) && (!q || plant.name.toLowerCase().includes(q.toLowerCase()) || (plant.city || "").toLowerCase().includes(q.toLowerCase())));
  const counts = visible.reduce<Record<string, number>>((acc, plant) => ({ ...acc, [plant.status]: (acc[plant.status] || 0) + 1 }), {});
  const tones = ["bg-emerald-500", "bg-slate-400", "bg-amber-400", "bg-red-500", "bg-[#f4857f]", "bg-sky-500"];

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
        {STATUS_ORDER.map((key, index) => (
          <Link key={key} href={`/usinas?status=${key}`} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5">
            <span className={`grid h-6 w-6 place-items-center rounded-full text-white ${tones[index]}`}>{index === 0 ? <Check size={12} /> : index === 4 ? <WifiOff size={12} /> : <X size={12} />}</span>
            <span>
              <span className="block text-[11px] text-muted">{PLANT_STATUS_LABEL[key]}</span>
              <span className="text-sm font-bold">{counts[key] || 0}<span className="font-normal text-muted"> / {visible.length}</span></span>
            </span>
          </Link>
        ))}
      </div>
      <form id="plant-search" action="/usinas" />
      <form action={bulkPlants} className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          <input form="plant-search" name="q" defaultValue={q} placeholder="Search your plants..." className="h-8 w-56 rounded-md border border-border bg-canvas px-2 text-xs outline-none" />
          <details className="relative">
            <summary className="flex h-8 cursor-pointer list-none items-center gap-1 rounded-md border border-border px-2 text-xs"><Filter size={13} /> Filter</summary>
            <div className="absolute z-20 mt-1 w-56 rounded-lg border border-border bg-popover p-2 text-xs shadow-lg">
              <p className="mb-1 font-bold">Advanced filters</p>
              {STATUS_ORDER.map((key) => <Link key={key} className="block rounded px-2 py-1 hover:bg-secondary" href={`/usinas?status=${key}`}>{PLANT_STATUS_LABEL[key]}</Link>)}
              <Link className="mt-1 block font-bold text-brand" href="/usinas">Limpar</Link>
            </div>
          </details>
          <Link href="/usinas/nova" className="inline-flex h-8 items-center gap-1 rounded-md bg-brand px-3 text-xs font-bold text-white"><Plus size={13} /> Add plant</Link>
          <div className="ml-auto flex items-center gap-1">
            <button className="grid h-8 w-8 place-items-center rounded-md border border-border" type="submit" formAction={syncNow} title="Sincronizar"><Download size={14} /></button>
            <details className="relative">
              <summary className="grid h-8 w-8 cursor-pointer list-none place-items-center rounded-md border border-border" aria-label="Mais ações"><MoreHorizontal size={14} /></summary>
              <div className="absolute right-0 z-20 mt-1 w-56 space-y-1 rounded-lg border border-border bg-popover p-2 text-xs shadow-lg">
                <button name="bulk" value="excluir" className="block w-full rounded px-2 py-1.5 text-left hover:bg-secondary">Excluir selecionadas</button>
                <button name="bulk" value="plano" className="block w-full rounded px-2 py-1.5 text-left hover:bg-secondary">Marcar plano SPE</button>
                <input type="hidden" name="plan" value="spe" />
                <input name="tag" placeholder="Tag em massa" className="h-8 w-full rounded-md border border-border px-2" />
                <button name="bulk" value="tag" className="block w-full rounded px-2 py-1.5 text-left hover:bg-secondary">Aplicar tag</button>
                <button formAction={importPortalPlants} className="block w-full rounded px-2 py-1.5 text-left hover:bg-secondary">Importar do portal</button>
                <Link href="/usinas/mapa" className="block rounded px-2 py-1.5 hover:bg-secondary">Mapa</Link>
              </div>
            </details>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th></th><th>Photo</th><th>Name</th><th>Location</th><th>Plan</th><th>Power</th><th>1D</th><th>30D</th><th>12M</th><th>Monthly PR</th><th>Yearly PR</th><th>Status</th><th>Assignee</th><th>Portal</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((plant) => {
                const owner = people.find((person) => person.id === plant.assigneeUserId);
                const points = generation.filter((point) => point.plantId === plant.id).map((point) => ({ date: String(point.date), energyKwh: Number(point.energyKwh) }));
                const vary = plant.status === "normal" && points.length > 400;
                return (
                  <tr key={plant.id}>
                    <td><input type="checkbox" name="id" value={plant.id} /></td>
                    <td><img src={plant.photoUrl || "/images/gdash/plant-without-photo.webp"} alt="" className="h-9 w-12 rounded object-cover" /></td>
                    <td><Link className="font-bold text-brand" href={`/usinas/${plant.id}`}>{plant.name}</Link></td>
                    <td>{plant.city}</td>
                    <td><span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand">{plant.plan}</span></td>
                    <td><span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold dark:bg-zinc-700">{Number(plant.powerKwp) >= 1000 ? `${(Number(plant.powerKwp) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MWp` : `${Number(plant.powerKwp).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kWp`}</span></td>
                    <td><Delta value={vary ? periodChange(points, 1) : null} /></td>
                    <td><Delta value={vary ? periodChange(points, 30) : null} /></td>
                    <td><Delta value={vary ? periodChange(points, 365) : null} /></td>
                    <td>{plant.performanceRatioMonth ? `${plant.performanceRatioMonth}%` : "0%"}</td>
                    <td>{plant.performanceRatioYear ? `${plant.performanceRatioYear}%` : "0%"}</td>
                    <td title={PLANT_STATUS_LABEL[plant.status]}>{statusIcon(plant.status)}</td>
                    <td>{owner ? <Avatar name={owner.name} /> : <span className="text-muted">—</span>}</td>
                    <td className="text-[11px] text-muted">{plant.portal || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-3 py-2 text-[11px] text-muted">
          <span>Registros por página <b className="text-foreground">10</b></span>
          <span className="rounded border border-border px-2 py-0.5 text-foreground">1</span>
        </div>
      </form>
    </div>
  );
}
