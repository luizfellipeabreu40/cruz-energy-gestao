import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { db } from "@/db";
import { charges, customers } from "@/db/schema";
import { chargeDisplayStatus } from "@/domain/uc-status";
import { brl } from "@/lib/format";
import { readSession } from "@/lib/session";

export default async function CobrancasPage() {
  const session = await readSession();
  let rows = await db().select().from(charges).where(and(eq(charges.organizationId, session!.organizationId), isNull(charges.deletedAt)));
  if (session!.role === "cliente" && session!.customerId) rows = rows.filter((row) => row.customerId === session!.customerId);
  const people = await db().select().from(customers);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-3">
        <div>
          <h1 className="text-base font-bold">Cobranças de clientes</h1>
          <p className="text-[11px] text-muted">Gerencie as cobranças das instalações de seus clientes.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex h-8 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted"><Search size={13} /><input placeholder="Busque por cobrança..." className="bg-transparent outline-none" /></label>
          <Link href="/cobrancas/gerar" className="inline-flex h-8 items-center gap-1 rounded-md bg-brand px-3 text-xs font-bold text-white"><Plus size={13} /> Gerar cobrança</Link>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th></th><th>ID da cobrança</th><th>Mês de referência</th><th>Responsáveis</th><th>Nome do cliente</th><th>Documento do cliente (CPF)</th><th>Documento do cliente (CNPJ)</th><th>Valor</th><th>Valor pago</th><th>Multas/juros</th><th>Desconto</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((charge) => {
              const person = people.find((item) => item.id === charge.customerId);
              return (
                <tr key={charge.id}>
                  <td><input type="checkbox" /></td>
                  <td><Link data-testid={`charge-${charge.numberBilling}`} className="font-bold text-brand" href={`/cobrancas/${charge.id}`}>{charge.numberBilling}</Link></td>
                  <td>{String(charge.monthReference).slice(0, 7)}</td>
                  <td><span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-[10px]">+</span></td>
                  <td className="max-w-[160px] truncate">{person?.name}</td>
                  <td>{person?.cpf || "—"}</td>
                  <td>{person?.cnpj || "—"}</td>
                  <td>{brl(charge.amount)}</td>
                  <td>{charge.amountPaid ? brl(charge.amountPaid) : "—"}</td>
                  <td>{Number(charge.fineInterestAmount) ? brl(charge.fineInterestAmount) : "—"}</td>
                  <td>{charge.discountPercentage ? `${charge.discountPercentage}%` : "—"}</td>
                  <td className="text-[11px]">{chargeDisplayStatus(charge.status)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between px-3 py-2 text-[11px] text-muted">
        <span>Registros por página <b className="text-foreground">10</b></span>
        <span className="rounded border border-brand px-2 py-0.5 text-brand">1</span>
      </div>
    </div>
  );
}
