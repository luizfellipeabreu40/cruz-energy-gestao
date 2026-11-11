import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { charges, chargeUnits, consumerUnits, energyBills } from "@/db/schema";
import { brl, kwhLabel } from "@/lib/format";
import { num } from "@/server/map";

export default async function PainelUcPage({ searchParams }: { searchParams: Promise<{ uc?: string }> }) {
  const { uc: ucId } = await searchParams;
  if (!ucId) return <PageHeader title="Escolha uma UC" description="Abra uma unidade e use Visualizar dados históricos." />;
  const [uc] = await db().select().from(consumerUnits).where(eq(consumerUnits.id, ucId));
  if (!uc) notFound();
  const bills = await db().select().from(energyBills).where(eq(energyBills.consumerUnitId, ucId));
  const links = await db().select().from(chargeUnits).where(eq(chargeUnits.consumerUnitId, ucId));
  const chargeRows = links.length ? await db().select().from(charges) : [];
  const related = chargeRows.filter((charge) => links.some((link) => link.chargeId === charge.id) && !charge.deletedAt);
  return (
    <div>
      <PageHeader title={uc.nome} eyebrow="Histórico da instalação" description="Consumo, injeção, gasto, multas e o que a Cruz recebeu em cobranças." />
      <Card className="mb-4">{uc.numeroInstalacao} · saldo {kwhLabel(uc.creditBalance)}</Card>
      <div className="grid gap-4 md:grid-cols-5">
        <Stat label="Consumo total" value={kwhLabel(bills.reduce((acc, bill) => acc + num(bill.tariffBlocks?.hfp?.consumptionKwh), 0))} />
        <Stat label="Injeção total" value={kwhLabel(bills.reduce((acc, bill) => acc + num(bill.tariffBlocks?.hfp?.injectionKwh), 0))} />
        <Stat label="Gasto com faturas" value={brl(bills.reduce((acc, bill) => acc + num(bill.accountValue), 0))} />
        <Stat label="Multas recebidas" value={brl(bills.reduce((acc, bill) => acc + num(bill.fines), 0))} />
        <Stat label="Recebido em cobranças" value={brl(related.filter((charge) => charge.status === "paid").reduce((acc, charge) => acc + num(charge.amountPaid), 0))} />
      </div>
    </div>
  );
}
