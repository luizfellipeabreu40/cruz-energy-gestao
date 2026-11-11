import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers } from "@/db/schema";
import { CUSTOMER_COLUMNS, customerColumn } from "@/domain/forms";
import { readSession } from "@/lib/session";
import { moveCustomerColumn } from "@/server/record";

export default async function QuadroClientesPage() {
  const session = await readSession();
  const people = await db().select().from(customers).where(and(eq(customers.organizationId, session!.organizationId), isNull(customers.deletedAt)));
  const ucs = await db().select().from(consumerUnits).where(eq(consumerUnits.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Quadro de clientes" description="A coluna segue o faturamento das UCs e pode ser movida à mão." actions={<Link className="text-sm font-semibold text-leaf" href="/clientes">Ver lista</Link>} />
      <div data-testid="customer-board" className="grid gap-3 md:grid-cols-5">
        {CUSTOMER_COLUMNS.map((column, index) => (
          <Card key={column} className={["border-slate-200", "border-amber-200", "border-sky-200", "border-red-200", "border-emerald-200"][index]}>
            <h2 className="text-xs font-bold">{column} <span className="text-muted">{people.filter((person) => customerColumn(person.customFields, ucs.filter((uc) => uc.customerId === person.id).map((uc) => uc.billingStatus)) === column).length}</span></h2>
            {people.filter((person) => customerColumn(person.customFields, ucs.filter((uc) => uc.customerId === person.id).map((uc) => uc.billingStatus)) === column).map((person) => (
              <div key={person.id} className="mt-2 rounded-md border border-border bg-card p-2 text-xs">
                <Link className="font-bold" href={`/clientes/${person.id}`}>{person.name}</Link>
                <form action={moveCustomerColumn} className="mt-2">
                  <input type="hidden" name="id" value={person.id} />
                  <select name="column" defaultValue={column} className="w-full rounded-lg border border-line bg-paper px-2 py-1 text-xs">
                    {CUSTOMER_COLUMNS.map((item) => <option key={item}>{item}</option>)}
                  </select>
                  <button className="mt-1 text-xs font-semibold text-leaf" type="submit">Mover</button>
                </form>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
