import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { LayoutGrid, List, Plus, Users } from "lucide-react";
import { Avatar } from "@/components/ui";
import { db } from "@/db";
import { customers, organizations, users } from "@/db/schema";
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
  const people = await db().select().from(users).where(eq(users.organizationId, session!.organizationId));

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-8 text-center">
        <Users className="mx-auto text-slate-400" />
        <p className="mt-2 text-sm font-bold">Import customers</p>
        <p className="text-[11px] text-muted">.csv .xlsx</p>
        <Link className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand" href="/clientes/importar">Click to download an .xlsx template</Link>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-2 px-3 py-3">
          <div>
            <h1 className="text-base font-bold">Your customers</h1>
            <p className="text-[11px] text-muted">Manage your customers and their installations.</p>
          </div>
          <div className="flex items-center gap-1 text-xs">
            <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-secondary px-2 font-bold"><List size={13} /> List</span>
            <Link href="/clientes/quadro" className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2"><LayoutGrid size={13} /> Board</Link>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
          <details className="relative">
            <summary className="flex h-8 cursor-pointer list-none items-center rounded-md border border-border px-2 text-xs">Filter 0</summary>
            <div className="absolute z-20 mt-1 w-64 rounded-lg border border-border bg-popover p-3 text-xs shadow-lg">
              <p className="mb-2 font-bold">Advanced filters</p>
              <form action={saveCustomerFilter} className="space-y-2">
                <input type="hidden" name="q" value={q || ""} />
                <input name="name" placeholder="Nome do filtro" className="h-8 w-full rounded-md border border-border px-2" />
                <button className="font-bold text-brand">+ Add filter</button>
              </form>
              <div className="mt-2 space-y-1">
                {(settings.savedCustomerFilters ?? []).map((filter) => <Link key={filter.name} className="block rounded px-1 py-1 hover:bg-secondary" href={`/clientes?q=${encodeURIComponent(filter.q)}`}>{filter.name}</Link>)}
              </div>
            </div>
          </details>
          <form action="/clientes"><input name="q" defaultValue={q} placeholder="Search..." className="h-8 w-48 rounded-md border border-border px-2 text-xs" /></form>
          <Link href="/clientes/novo" className="ml-auto inline-flex h-8 items-center gap-1 rounded-md bg-brand px-3 text-xs font-bold text-white"><Plus size={13} /> New customer</Link>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th></th><th>Status</th><th>Name / company name</th><th>Assignees</th><th>Email</th><th>Phone</th><th>Tags</th><th>CPF / CNPJ</th><th>Customer number</th><th>Send email</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((customer) => {
                const owner = people.find((person) => person.id === customer.assigneeUserId);
                return (
                  <tr key={customer.id}>
                    <td><input type="checkbox" /></td>
                    <td><i className={`inline-block h-2.5 w-2.5 rounded-full ${customer.separateBilling ? "bg-amber-400" : "bg-emerald-500"}`} /></td>
                    <td><Link className="font-bold" href={`/clientes/${customer.id}`}>{customer.name}</Link></td>
                    <td>{owner ? <Avatar name={owner.name} /> : <span className="text-muted">—</span>}</td>
                    <td>{customer.email || "—"}</td>
                    <td>{customer.phone || "—"}</td>
                    <td>{(customer.tags ?? []).join(", ") || "—"}</td>
                    <td>{maskDocument(customer.cpf || customer.cnpj, true)}</td>
                    <td>{customer.customerNumber || "—"}</td>
                    <td>{customer.emailSendingEnabled ? "Yes" : "No"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
