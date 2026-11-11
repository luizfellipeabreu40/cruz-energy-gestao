import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { ButtonLink } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers, plants } from "@/db/schema";
import { UC_BILLING_LABEL, modalityLabel } from "@/domain/labels";
import { readSession } from "@/lib/session";
import { updateUcsFromSheet } from "@/server/record";

const DOT: Record<string, string> = {
  vencido: "bg-red-500",
  nao_emitida: "bg-sky-500",
  aguardando: "bg-amber-500",
  recebido: "bg-emerald-500",
  sem_faturamento: "bg-slate-400",
};

export default async function UnidadesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session!.organizationId), isNull(consumerUnits.deletedAt)));
  const people = await db().select().from(customers).where(eq(customers.organizationId, session!.organizationId));
  const plantRows = await db().select().from(plants).where(eq(plants.organizationId, session!.organizationId));
  const filtered = rows.filter((uc) => (!status || uc.billingStatus === status) && (!q || uc.nome.toLowerCase().includes(q.toLowerCase()) || uc.numeroInstalacao.includes(q)));
  const counts = rows.reduce<Record<string, number>>((acc, uc) => ({ ...acc, [uc.billingStatus]: (acc[uc.billingStatus] || 0) + 1 }), {});

  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-5">
        {Object.entries(UC_BILLING_LABEL).map(([key, label]) => (
          <Link key={key} href={`/unidades?status=${key}`} className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2">
            <span className="flex items-center gap-2 text-xs"><i className={`h-2.5 w-2.5 rounded-full ${DOT[key] || "bg-slate-300"}`} />{label}</span>
            <span className="text-sm font-bold">{counts[key] || 0}<span className="block text-[10px] font-normal text-muted">/ {rows.length}</span></span>
          </Link>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
          <div>
            <h1 className="text-base font-bold">Unidades consumidoras</h1>
            <p className="text-[11px] text-muted">Consulte as instalações de unidades consumidoras que estão associadas aos seus clientes.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form action="/unidades"><input name="q" defaultValue={q} placeholder="Pesquisar UC..." className="h-8 rounded-md border border-border px-2 text-xs" /></form>
            <ButtonLink href="/unidades/nova">Criar UC</ButtonLink>
            <form action={updateUcsFromSheet} className="flex items-center gap-1 text-[11px]">
              <input name="file" type="file" accept=".xlsx" required className="max-w-[140px]" />
              <button className="h-8 rounded-md border border-border px-2" type="submit">Exportar/Importar</button>
            </form>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th></th><th>Status</th><th>Usina</th><th>Cliente</th><th>CPF/CNPJ</th><th>Concessionária</th><th>Número UC</th><th>Novo número UC</th><th>Nome</th><th>Endereço completo</th><th>Tipo</th><th>Percentual do rateio</th><th>Modalidade</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((uc) => {
                const person = people.find((item) => item.id === uc.customerId);
                const plant = plantRows.find((item) => item.id === uc.plantId);
                return (
                  <tr key={uc.id}>
                    <td><input type="checkbox" /></td>
                    <td><i className={`inline-block h-2.5 w-2.5 rounded-full ${DOT[uc.billingStatus] || "bg-slate-300"}`} title={UC_BILLING_LABEL[uc.billingStatus]} /></td>
                    <td className="max-w-[120px] truncate">{plant?.name}</td>
                    <td className="max-w-[140px] truncate">{person?.name}</td>
                    <td>{person?.cpf || person?.cnpj || uc.document}</td>
                    <td>{uc.provider}</td>
                    <td><Link className="font-bold text-brand" href={`/unidades/${uc.id}`}>{uc.numeroInstalacao}</Link></td>
                    <td>{uc.novoNumeroInstalacao || "—"}</td>
                    <td>{uc.nome}</td>
                    <td className="max-w-[180px] truncate">{uc.street || "Não definido"}</td>
                    <td><span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${uc.unidadeGeradora ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-500"}`}>{uc.unidadeGeradora ? "Geradora" : "Recebedora"}</span></td>
                    <td>{uc.compensationPercentage ? `${uc.compensationPercentage}%` : "0%"}</td>
                    <td>{modalityLabel(uc.modalidadeTarifaria)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-end gap-1 px-3 py-2 text-[11px]">
          <span className="rounded border border-brand px-2 py-0.5 text-brand">1</span>
        </div>
      </div>
    </div>
  );
}
