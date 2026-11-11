import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { ButtonLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers, energyBills, organizations } from "@/db/schema";
import { maskDocument } from "@/domain/labels";
import { readSession } from "@/lib/session";
import { settingsOf } from "@/server/map";
import { saveCustomerFilter } from "@/server/record";

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const session = await readSession();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, session!.organizationId));
  const settings = settingsOf(org?.settings);
  let rows = await db().select().from(customers).where(and(eq(customers.organizationId, session!.organizationId), isNull(customers.deletedAt)));
  if (session!.role === "cliente") rows = rows.filter((row) => row.id === session!.customerId);
  if (q) rows = rows.filter((row) => row.name.toLowerCase().includes(q.toLowerCase()));
  const ucs = await db().select().from(consumerUnits).where(eq(consumerUnits.organizationId, session!.organizationId));
  const bills = await db().select().from(energyBills).where(eq(energyBills.organizationId, session!.organizationId));
  const month = "2026-10";
  return (
    <div>
      <PageHeader title="Clientes" description="Cadastro da geração compartilhada, com captura de faturas e segmentos." actions={<><ButtonLink href="/clientes/novo">Novo cliente</ButtonLink><ButtonLink href="/clientes/quadro" variant="outline">Quadro</ButtonLink><ButtonLink href="/clientes/segmentos" variant="outline">Segmentos</ButtonLink><ButtonLink href="/clientes/importar" variant="outline">Importar</ButtonLink><ButtonLink href="/contratos" variant="outline">Contratos</ButtonLink></>} />
      <form className="mb-2 flex gap-2"><input name="q" defaultValue={q} placeholder="Buscar por nome" className="rounded-full border border-line bg-paper px-4 py-2" /><button className="text-sm font-semibold text-leaf">Filtrar</button></form>
      <form action={saveCustomerFilter} className="mb-4 flex gap-2">
        <input type="hidden" name="q" value={q || ""} />
        <input name="name" placeholder="Nome do filtro salvo" className="rounded-full border border-line bg-paper px-4 py-2 text-sm" />
        <button className="text-sm font-semibold text-leaf">Salvar filtro</button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">{(settings.savedCustomerFilters ?? []).map((filter) => <Link key={filter.name} className="rounded-full bg-paper px-3 py-1" href={`/clientes?q=${encodeURIComponent(filter.q)}`}>{filter.name}</Link>)}</div>
      <div className="table-wrap rounded-3xl border border-line bg-paper">
        <table className="data">
          <thead><tr><th>Nome</th><th>Documento</th><th>Cidade</th><th>E-mail</th><th>Faturas no mês</th><th>Boleto separado</th></tr></thead>
          <tbody>
            {rows.map((customer) => {
              const own = ucs.filter((uc) => uc.customerId === customer.id);
              const captured = own.filter((uc) => bills.some((bill) => bill.consumerUnitId === uc.id && String(bill.referenceMonth).startsWith(month) && bill.status === 1)).length;
              return (
                <tr key={customer.id}>
                  <td><Link className="font-semibold text-pine" href={`/clientes/${customer.id}`}>{customer.name}</Link></td>
                  <td>{maskDocument(customer.cpf || customer.cnpj, session!.role !== "membro" || true)}</td>
                  <td>{customer.city}</td>
                  <td>{customer.emailSendingEnabled ? customer.email : "envio desligado"}</td>
                  <td>{captured}/{own.length}</td>
                  <td>{customer.separateBilling ? "Sim" : "Não"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
