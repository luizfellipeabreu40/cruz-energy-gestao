import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Badge, ButtonLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { charges, customers } from "@/db/schema";
import { chargeDisplayStatus } from "@/domain/uc-status";
import { brl, dateBr, monthBr } from "@/lib/format";
import { readSession } from "@/lib/session";

export default async function CobrancasPage() {
  const session = await readSession();
  let rows = await db().select().from(charges).where(and(eq(charges.organizationId, session!.organizationId), isNull(charges.deletedAt)));
  if (session!.role === "cliente" && session!.customerId) rows = rows.filter((row) => row.customerId === session!.customerId);
  const people = await db().select().from(customers);
  return (
    <div>
      <PageHeader title="Cobranças" description="Demonstrativo é extrato. Cobrança emite boleto e PIX no Asaas — aqui, no modo simulado." actions={<><ButtonLink href="/cobrancas/gerar">Gerar</ButtonLink><ButtonLink href="/cobrancas/links" variant="outline">Links</ButtonLink><ButtonLink href="/cobrancas/notas" variant="outline">Notas</ButtonLink></>} />
      <div className="table-wrap rounded-3xl border border-line bg-paper">
        <table className="data">
          <thead><tr><th>Nº</th><th>Mês</th><th>Cliente</th><th>Valor</th><th>Pago</th><th>Juros/multa</th><th>Comissão</th><th>Status</th><th>Envio</th><th>Vencimento</th></tr></thead>
          <tbody>
            {rows.map((charge) => (
              <tr key={charge.id}>
                <td><Link data-testid={`charge-${charge.numberBilling}`} className="font-semibold text-pine" href={`/cobrancas/${charge.id}`}>{charge.numberBilling}</Link><div className="text-xs text-muted">{charge.kind}</div></td>
                <td>{monthBr(String(charge.monthReference))}</td>
                <td>{people.find((person) => person.id === charge.customerId)?.name}</td>
                <td>{brl(charge.amount)}</td>
                <td>{charge.amountPaid ? brl(charge.amountPaid) : "—"}</td>
                <td>{brl(charge.fineInterestAmount)}</td>
                <td>{charge.commissionAmount ? brl(charge.commissionAmount) : "—"} <span className="text-xs text-muted">{charge.commissionStatus}</span></td>
                <td><Badge tone={charge.status === "overdue" ? "clay" : charge.status === "paid" ? "mist" : "amber"}>{chargeDisplayStatus(charge.status)}</Badge></td>
                <td>{charge.sentStatus}</td>
                <td>{dateBr(charge.dueDate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
