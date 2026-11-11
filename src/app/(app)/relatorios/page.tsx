import Link from "next/link";
import { eq } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { investorReports, monthlyReports, plants } from "@/db/schema";
import { brl, kwhLabel, monthBr } from "@/lib/format";
import { readSession } from "@/lib/session";
import { makeReport } from "@/server/actions";

export default async function RelatoriosPage() {
  const session = await readSession();
  const plantRows = await db().select().from(plants).where(eq(plants.organizationId, session!.organizationId));
  const monthly = await db().select().from(monthlyReports).where(eq(monthlyReports.organizationId, session!.organizationId));
  const investor = await db().select().from(investorReports).where(eq(investorReports.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Relatórios" description="Produção mensal e remuneração do investidor. O envio automático do dia 1 fica no cron." />
      <form action={makeReport} className="mb-6 flex flex-wrap gap-2 rounded-3xl border border-line bg-paper p-4">
        <select name="plantId" className="rounded-xl border border-line px-3 py-2">{plantRows.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}</select>
        <input name="month" defaultValue="2026-10" className="rounded-xl border border-line px-3 py-2" />
        <button name="kind" value="mensal" className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Gerar mensal</button>
        <button name="kind" value="investidor" className="rounded-full border border-line px-4 py-2 text-sm">Gerar investidor</button>
      </form>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Produção</h2>
          {monthly.map((report) => <p key={report.id} className="py-1 text-sm">{plantRows.find((plant) => plant.id === report.plantId)?.name} · {monthBr(String(report.month))} · {kwhLabel(report.productionKwh)} · economia {brl(report.savingsBrl)} · CO₂ {report.equivalences?.kgCo2 ?? "—"} kg</p>)}
          {!monthly.length ? <p className="text-sm text-muted">Nenhum relatório mensal ainda.</p> : null}
        </Card>
        <Card>
          <h2 className="font-semibold">Investidor</h2>
          {investor.map((report) => <p key={report.id} className="py-1 text-sm"><Link href={`/relatorios/${report.id}`}>{report.ruleName}</Link> · {monthBr(String(report.month))} · a pagar {brl(report.amountToPay)}{report.incomplete ? " · incompleto" : ""}</p>)}
          {!investor.length ? <p className="text-sm text-muted">Nenhum relatório de investidor ainda.</p> : null}
        </Card>
      </div>
    </div>
  );
}
