import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Badge, ButtonLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { energyBills } from "@/db/schema";
import { BILL_STATUS } from "@/domain/labels";
import { brl, monthBr } from "@/lib/format";
import { readSession } from "@/lib/session";

export default async function FaturasPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(energyBills).where(and(eq(energyBills.organizationId, session!.organizationId), isNull(energyBills.deletedAt)));
  const filtered = status ? rows.filter((bill) => String(bill.status) === status) : rows;
  return (
    <div>
      <PageHeader title="Faturas da concessionária" description="Equatorial Goiás. Entrada por PDF, XML ou lançamento manual." actions={<ButtonLink href="/faturas/nova">Inserir fatura</ButtonLink>} />
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {Object.entries(BILL_STATUS).map(([key, label]) => <Link key={key} className="rounded-full bg-paper px-3 py-1" href={`/faturas?status=${key}`}>{label}</Link>)}
      </div>
      <div className="table-wrap rounded-3xl border border-line bg-paper">
        <table className="data">
          <thead><tr><th>Referência</th><th>UC</th><th>Valor</th><th>Vencimento</th><th>Origem</th><th>Status</th></tr></thead>
          <tbody>
            {filtered.map((bill) => (
              <tr key={bill.id}>
                <td><Link className="font-semibold text-pine" href={`/faturas/${bill.id}`}>{monthBr(String(bill.referenceMonth))}</Link></td>
                <td>{bill.installationNumber}</td>
                <td>{brl(bill.accountValue)}</td>
                <td>{bill.dueDate}</td>
                <td>{bill.source}</td>
                <td><Badge tone={bill.status === 2 ? "clay" : bill.status === 1 ? "mist" : "amber"}>{BILL_STATUS[bill.status]}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
