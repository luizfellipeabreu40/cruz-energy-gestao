import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { EnergyCharts, type MonthPoint } from "@/components/energy-charts";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers, devices, energyBills, energyBillPlants, plantGenerations, plants, tickets, timelineEvents, charges } from "@/db/schema";
import { PLANT_STATUS_LABEL } from "@/domain/labels";
import { brl, kwhLabel, monthBr } from "@/lib/format";
import { makeReport, syncNow } from "@/server/actions";
import { mergePlants, undoPlantMerge } from "@/server/record";

const TABS = ["visao", "atual", "timeline", "dispositivos", "clientes", "ucs", "distribuicao", "faturas", "cobrancas", "regras", "info"] as const;

export default async function UsinaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const { aba = "visao" } = await searchParams;
  const [plant] = await db().select().from(plants).where(eq(plants.id, id));
  if (!plant || plant.deletedAt) notFound();
  const deviceRows = await db().select().from(devices).where(eq(devices.plantId, id));
  const ucs = await db().select().from(consumerUnits).where(and(eq(consumerUnits.plantId, id)));
  const generation = await db().select().from(plantGenerations).where(eq(plantGenerations.plantId, id));
  const ticketRows = await db().select().from(tickets).where(eq(tickets.plantId, id));
  const allPlants = await db().select().from(plants).where(eq(plants.organizationId, plant.organizationId));
  const mergedSources = allPlants.filter((item) => item.mergedIntoId === plant.id);
  const events = await db().select().from(timelineEvents).where(eq(timelineEvents.entityId, id));
  const billLinks = await db().select().from(energyBillPlants).where(eq(energyBillPlants.plantId, id));
  const billRows = billLinks.length ? await db().select().from(energyBills) : [];
  const plantBills = billRows.filter((bill) => billLinks.some((link) => link.billId === bill.id));
  const chargeRows = await db().select().from(charges).where(eq(charges.plantId, id));
  const people = await db().select().from(customers);
  return (
    <div>
      <PageHeader eyebrow={plant.city || ""} title={plant.name} description={`${plant.powerKwp} kWp · ${plant.portal || "sem portal"} · plano ${plant.plan.toUpperCase()}${plant.isCluster ? " · usina mesclada" : ""}`} actions={<><Badge>{PLANT_STATUS_LABEL[plant.status]}</Badge><Link className="rounded-full border border-line bg-paper px-4 py-2 text-sm" href={`/usinas/${id}/editar`}>Editar</Link></>} />
      <form action={mergePlants} className="mb-4 flex flex-wrap items-end gap-2 text-sm">
        <input type="hidden" name="sourceId" value={plant.id} />
        <label>Mesclar esta usina em
          <select name="targetId" className="ml-2 rounded-xl border border-line px-3 py-2">
            {allPlants.filter((item) => item.id !== plant.id && !item.mergedIntoId && !item.deletedAt).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button className="rounded-full bg-pine px-4 py-2 font-semibold text-white" type="submit">Mesclar</button>
      </form>
      {mergedSources.map((item) => (
        <form key={item.id} action={undoPlantMerge} className="mb-2 text-sm">
          <input type="hidden" name="sourceId" value={item.id} />
          {item.name} está mesclada aqui. <button className="font-semibold text-leaf">Desfazer mesclagem</button>
        </form>
      ))}
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {TABS.map((tab) => <Link key={tab} className={`rounded-md px-3 py-1 text-xs ${aba === tab ? "bg-brand text-white" : "border border-border bg-card"}`} href={`/usinas/${id}?aba=${tab}`}>{tab}</Link>)}
        <Link className="rounded-full bg-paper px-3 py-1" href={`/usinas/${id}?aba=chamados`}>chamados ({ticketRows.length})</Link>
      </div>
      {aba === "visao" ? (
        <div className="space-y-3">
          {(() => {
            const labels = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
            const consumo = ucs.reduce((acc, uc) => acc + Number(uc.avgConsumption || 0), 0);
            const months: MonthPoint[] = labels.map((label, index) => {
              const generated = generation.filter((point) => Number(String(point.date).slice(5, 7)) === index + 1).reduce((acc, point) => acc + Number(point.energyKwh || 0), 0);
              const gerada = generated || Number(plant.monthlyEstimate?.[index] || 0);
              const billed = chargeRows.filter((charge) => Number(String(charge.monthReference).slice(5, 7)) === index + 1).reduce((acc, charge) => acc + Number(charge.amount), 0);
              return { label, consumo, saldoAcumulado: Number(ucs.reduce((acc, uc) => acc + Number(uc.creditBalance || 0), 0)), gerada, saldoUtilizado: Math.min(gerada, consumo), usina: 0, consumidor: billed, investidor: 0 };
            });
            const paid = ucs.filter((uc) => uc.billingStatus === "recebido").length;
            const waiting = ucs.filter((uc) => uc.billingStatus === "aguardando").length;
            const overdue = ucs.filter((uc) => uc.billingStatus === "vencido").length;
            return <EnergyCharts months={months} paid={paid} waiting={waiting} overdue={overdue} open={Math.max(ucs.length - paid - waiting - overdue, 0)} />;
          })()}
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
      {aba === "atual" ? <Card><h2 className="font-semibold">Agora</h2>{deviceRows.map((device) => <p key={device.id} className="text-sm">{device.name}: {device.instantPowerKw} kW · {device.status}</p>)}<p className="mt-2 text-sm text-muted">Geração de hoje {kwhLabel(plant.production1d)}.</p></Card> : null}
      {aba === "timeline" ? <Card>{events.length ? events.map((event) => <p key={event.id}>{event.title} · {event.body}</p>) : <p className="text-sm text-muted">Sem eventos nesta usina.</p>}</Card> : null}
      {aba === "clientes" ? <Card>{ucs.map((uc) => <p key={uc.id}>{people.find((person) => person.id === uc.customerId)?.name} · <Link href={`/unidades/${uc.id}`}>{uc.nome}</Link></p>)}</Card> : null}
      {aba === "distribuicao" ? <Card><Link className="font-semibold text-leaf" href="/unidades/distribuicao">Abrir a distribuição do mês</Link></Card> : null}
      {aba === "faturas" ? <Card>{plantBills.map((bill) => <p key={bill.id}><Link href={`/faturas/${bill.id}`}>{bill.installationNumber}</Link> · {monthBr(String(bill.referenceMonth))} · {brl(bill.accountValue)}</p>)}</Card> : null}
      {aba === "cobrancas" ? <Card>{chargeRows.map((charge) => <p key={charge.id}><Link href={`/cobrancas/${charge.id}`}>#{charge.numberBilling}</Link> · {brl(charge.amount)} · {charge.status}</p>)}{!chargeRows.length ? <p>Nenhuma cobrança.</p> : null}</Card> : null}
      {aba === "chamados" ? <Card>{ticketRows.map((ticket) => <p key={ticket.id}><Link href={`/chamados/${ticket.id}`}>{ticket.title}</Link> · {ticket.status}</p>)}{!ticketRows.length ? <p>Nenhum chamado nesta usina.</p> : null}</Card> : null}
    </div>
  );
}
