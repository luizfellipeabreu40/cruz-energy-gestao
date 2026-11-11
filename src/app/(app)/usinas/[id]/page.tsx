import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, devices, plantGenerations, plants, tickets } from "@/db/schema";
import { PLANT_STATUS_LABEL } from "@/domain/labels";
import { brl, kwhLabel } from "@/lib/format";
import { makeReport, syncNow } from "@/server/actions";

const TABS = ["visao", "dispositivos", "ucs", "regras", "info"] as const;

export default async function UsinaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const { aba = "visao" } = await searchParams;
  const [plant] = await db().select().from(plants).where(eq(plants.id, id));
  if (!plant || plant.deletedAt) notFound();
  const deviceRows = await db().select().from(devices).where(eq(devices.plantId, id));
  const ucs = await db().select().from(consumerUnits).where(and(eq(consumerUnits.plantId, id)));
  const generation = await db().select().from(plantGenerations).where(eq(plantGenerations.plantId, id));
  const ticketRows = await db().select().from(tickets).where(eq(tickets.plantId, id));
  return (
    <div>
      <PageHeader eyebrow={plant.city || ""} title={plant.name} description={`${plant.powerKwp} kWp · ${plant.portal || "sem portal"} · plano ${plant.plan.toUpperCase()}`} actions={<Badge>{PLANT_STATUS_LABEL[plant.status]}</Badge>} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {TABS.map((tab) => <Link key={tab} className={`rounded-full px-3 py-1 ${aba === tab ? "bg-pine text-white" : "bg-paper"}`} href={`/usinas/${id}?aba=${tab}`}>{tab}</Link>)}
        <Link className="rounded-full bg-paper px-3 py-1" href={`/usinas/${id}?aba=chamados`}>chamados ({ticketRows.length})</Link>
      </div>
      {aba === "visao" ? (
        <div className="grid gap-4 md:grid-cols-4">
          <Stat label="Hoje" value={kwhLabel(plant.production1d)} />
          <Stat label="30 dias" value={kwhLabel(plant.production30d)} />
          <Stat label="PR mensal" value={plant.performanceRatioMonth ? `${plant.performanceRatioMonth}%` : "—"} hint="Geração ÷ estimativa do mês" />
          <Stat label="Preço da energia" value={brl(plant.energyPrice)} />
          <Card className="md:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-pine">Geração diária recente</h2>
              <form action={syncNow}><input type="hidden" name="plantId" value={id} /><button className="text-sm font-semibold text-leaf" type="submit">Sincronizar Solplanet</button></form>
            </div>
            <div className="mt-4 flex h-28 items-end gap-1">
              {generation.slice(-30).map((point) => <div key={point.date} title={`${point.date}: ${point.energyKwh} kWh`} className="flex-1 rounded-t bg-leaf" style={{ height: `${Math.min(100, Number(point.energyKwh) / 3)}%` }} />)}
            </div>
            <p className="mt-2 text-xs text-muted">{generation.length} dias na série. Economia e equivalências ficam no relatório mensal.</p>
          </Card>
        </div>
      ) : null}
      {aba === "dispositivos" ? (
        <Card>{deviceRows.length ? deviceRows.map((device) => <p key={device.id} className="border-b border-line py-2">{device.name} · {device.model} · {device.serial} · {device.status} · {device.instantPowerKw} kW agora</p>) : <p>Nenhum inversor cadastrado. A usina segue aguardando integração.</p>}</Card>
      ) : null}
      {aba === "ucs" ? (
        <Card>{ucs.map((uc) => <p key={uc.id} className="py-1"><Link className="font-semibold text-pine" href={`/unidades/${uc.id}`}>{uc.nome}</Link> · UC {uc.numeroInstalacao} · {uc.unidadeGeradora ? "geradora" : `${uc.compensationPercentage || 0}%`}</p>)}</Card>
      ) : null}
      {aba === "regras" ? (
        <Card>
          <p>Regra de cobrança, remuneração e comissão desta usina ficam em <Link className="font-semibold text-leaf" href="/regras">Regras</Link>.</p>
          <p className="mt-2 text-sm text-muted">Prioridade de injeção: {plant.surplusPriorityEnabled ? "ligada" : "desligada"}.</p>
          <form action={makeReport} className="mt-4 flex flex-wrap gap-2">
            <input type="hidden" name="plantId" value={id} />
            <input name="month" defaultValue="2026-10" className="rounded-xl border border-line px-3 py-2" />
            <button name="kind" value="mensal" className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Gerar relatório mensal</button>
            <button name="kind" value="investidor" className="rounded-full border border-line px-4 py-2 text-sm font-semibold">Gerar relatório do investidor</button>
          </form>
        </Card>
      ) : null}
      {aba === "info" ? (
        <Card>
          <p>{plant.street}, {plant.city}/{plant.state}</p>
          <p className="mt-2">Capex {brl(plant.capex)} · acesso público {plant.publicAccessEnabled ? <Link href={`/u/${plant.publicToken}`}>aberto</Link> : "fechado"}</p>
          <p className="mt-2 text-sm text-muted">Estimativa mensal (kWh): {(plant.monthlyEstimate ?? []).join(" · ") || "não calculada"}</p>
        </Card>
      ) : null}
      {aba === "chamados" ? <Card>{ticketRows.map((ticket) => <p key={ticket.id}><Link href={`/chamados/${ticket.id}`}>{ticket.title}</Link> · {ticket.status}</p>)}{!ticketRows.length ? <p>Nenhum chamado nesta usina.</p> : null}</Card> : null}
    </div>
  );
}
