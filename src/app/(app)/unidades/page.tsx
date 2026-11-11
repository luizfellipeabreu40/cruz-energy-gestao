import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Badge, ButtonLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers, plants } from "@/db/schema";
import { UC_BILLING_LABEL, connectionLabel, modalityLabel } from "@/domain/labels";
import { utilityLabel } from "@/domain/providers";
import { readSession } from "@/lib/session";
import { updateUcsFromSheet } from "@/server/record";

export default async function UnidadesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session!.organizationId), isNull(consumerUnits.deletedAt)));
  const people = await db().select().from(customers).where(eq(customers.organizationId, session!.organizationId));
  const plantRows = await db().select().from(plants).where(eq(plants.organizationId, session!.organizationId));
  const filtered = status ? rows.filter((uc) => uc.billingStatus === status) : rows;
  return (
    <div>
      <PageHeader title="Unidades consumidoras" description="Rateio, desconto, carência e status de faturamento." actions={<><ButtonLink href="/unidades/nova">Nova UC</ButtonLink><ButtonLink href="/unidades/distribuicao" variant="outline">Distribuição</ButtonLink><ButtonLink href="/unidades/mapa" variant="outline">Mapa</ButtonLink></>} />
      <form action={updateUcsFromSheet} className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span>Atualizar em massa (.xlsx: número, desconto, compensação, nome)</span>
        <input name="file" type="file" accept=".xlsx" required />
        <button className="rounded-full border border-line px-3 py-1" type="submit">Atualizar</button>
      </form>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {Object.entries(UC_BILLING_LABEL).map(([key, label]) => <Link key={key} className="rounded-full bg-paper px-3 py-1" href={`/unidades?status=${key}`}>{label}</Link>)}
      </div>
      <div className="table-wrap rounded-3xl border border-line bg-paper">
        <table className="data">
          <thead><tr><th>UC</th><th>Cliente</th><th>Usina</th><th>Concessionária</th><th>Conexão</th><th>Modalidade</th><th>% rateio</th><th>Desconto</th><th>Status</th></tr></thead>
          <tbody>
            {filtered.map((uc) => (
              <tr key={uc.id}>
                <td><Link className="font-semibold text-pine" href={`/unidades/${uc.id}`}>{uc.nome}</Link><div className="text-xs text-muted">{uc.numeroInstalacao}</div></td>
                <td>{people.find((person) => person.id === uc.customerId)?.name}</td>
                <td>{plantRows.find((plant) => plant.id === uc.plantId)?.name}</td>
                <td>{utilityLabel(uc.provider)}</td>
                <td>{connectionLabel(uc.connectionType)}</td>
                <td>{modalityLabel(uc.modalidadeTarifaria)}</td>
                <td>{uc.compensationPercentage ?? "—"}%</td>
                <td>{uc.discountPercentage ?? "—"}%</td>
                <td><Badge>{UC_BILLING_LABEL[uc.billingStatus] || uc.billingStatus}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
