import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { investorReports, plants } from "@/db/schema";
import { brl, monthBr } from "@/lib/format";

export default async function RelatorioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [report] = await db().select().from(investorReports).where(eq(investorReports.id, id));
  if (!report) notFound();
  const [plant] = await db().select().from(plants).where(eq(plants.id, report.plantId));
  return (
    <div>
      <PageHeader title={`Investidor · ${plant?.name}`} description={`${report.ruleName} · ${monthBr(String(report.month))}`} />
      <Card>
        <p>Faturado {brl(report.billedValue)}</p>
        <p>Dedução da fatura da geradora {brl(report.deductedGeneratorBill)}</p>
        <p className="mt-3 text-2xl font-semibold text-pine">A pagar {brl(report.amountToPay)}</p>
        {(report.warnings ?? []).map((warning) => <p key={warning} className="mt-2 text-sm text-amber">{warning}</p>)}
        <h2 className="mt-4 font-semibold">Lançamentos do mês</h2>
        {(report.entries ?? []).map((entry, index) => <p key={index} className="text-sm">{String((entry as { kind?: string }).kind)} · {brl(String((entry as { value?: string }).value))} · {String((entry as { description?: string }).description || "")}</p>)}
      </Card>
    </div>
  );
}
