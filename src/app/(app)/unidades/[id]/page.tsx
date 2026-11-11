import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers, energyBills, energyCreditSources, timelineEvents } from "@/db/schema";
import { UC_BILLING_LABEL } from "@/domain/labels";
import { brl, kwhLabel, monthBr } from "@/lib/format";
import { num } from "@/server/map";

export default async function UnidadePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [uc] = await db().select().from(consumerUnits).where(eq(consumerUnits.id, id));
  if (!uc) notFound();
  const [customer] = uc.customerId ? await db().select().from(customers).where(eq(customers.id, uc.customerId)) : [];
  const sources = await db().select().from(energyCreditSources).where(eq(energyCreditSources.consumerUnitId, id));
  const bills = await db().select().from(energyBills).where(eq(energyBills.consumerUnitId, id));
  const events = await db().select().from(timelineEvents).where(eq(timelineEvents.entityId, id));
  const consumo = bills.reduce((acc, bill) => acc + num(bill.tariffBlocks?.hfp?.consumptionKwh), 0);
  const injecao = bills.reduce((acc, bill) => acc + num(bill.tariffBlocks?.hfp?.injectionKwh), 0);
  const gasto = bills.reduce((acc, bill) => acc + num(bill.accountValue), 0);
  const multas = bills.reduce((acc, bill) => acc + num(bill.fines), 0);
  return (
    <div>
      <PageHeader title={uc.nome} eyebrow={uc.numeroInstalacao} description={`${customer?.name || "Sem cliente"} · ${UC_BILLING_LABEL[uc.billingStatus] || uc.billingStatus}`} actions={<Link className="text-sm font-semibold text-leaf" href={`/unidades/painel?uc=${id}`}>Ver dados históricos</Link>} />
      <div className="grid gap-4 md:grid-cols-3">
        <Card><p className="text-sm text-muted">Desconto / carência</p><p className="text-xl font-semibold">{uc.discountPercentage ?? "—"}% · {uc.graceMonths} meses</p><p className="text-sm text-muted">Desconto na carência: {uc.discountInGracePct ?? "—"}%</p></Card>
        <Card><p className="text-sm text-muted">Contrato</p><p>{uc.contractStart || "—"} até {uc.contractEnd || "sem fim"}</p><p className="text-sm text-muted">Saldo {kwhLabel(uc.creditBalance)} · média {kwhLabel(uc.avgConsumption)}</p></Card>
        <Card><p className="text-sm text-muted">Fontes de crédito</p>{sources.map((source) => <p key={source.id}>{source.percentage}% rateio · recomendado {source.recommendedPercentage ?? "—"}% {source.priority ? `· prioridade ${source.priority}` : ""}</p>)}{!sources.length ? <p>Nenhuma fonte.</p> : null}</Card>
      </div>
      <Card className="mt-4">
        <h2 className="font-semibold">Faturas</h2>
        {bills.map((bill) => <p key={bill.id} className="py-1"><Link href={`/faturas/${bill.id}`}>{monthBr(String(bill.referenceMonth))}</Link> · {brl(bill.accountValue)} · <Badge>{bill.status}</Badge></p>)}
      </Card>
      <div className="mt-4 grid gap-4 md:grid-cols-5">
        <Stat label="Consumo" value={kwhLabel(consumo)} />
        <Stat label="Injeção" value={kwhLabel(injecao)} />
        <Stat label="Gasto com faturas" value={brl(gasto)} />
        <Stat label="Multas" value={brl(multas)} />
        <Stat label="Economia inicial" value={brl(uc.totalSavingsSeed)} />
      </div>
      <Card className="mt-4"><h2 className="font-semibold">Linha do tempo</h2>{events.length ? events.map((event) => <p key={event.id}>{event.title}</p>) : <p className="text-sm text-muted">Sem eventos ainda. Alterações de desconto passam a ser registradas daqui para a frente.</p>}</Card>
      <p className="mt-3 text-sm text-muted">Fórmulas personalizadas: {JSON.stringify(uc.customFields)} — expressões não confirmadas permanecem vazias.</p>
    </div>
  );
}
