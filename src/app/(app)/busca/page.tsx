import Link from "next/link";
import { and, eq, ilike, isNull } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";
import { charges, customers, plants } from "@/db/schema";
import { readSession } from "@/lib/session";

export default async function BuscaPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const session = await readSession();
  const like = `%${q}%`;
  const plantRows = q ? await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), ilike(plants.name, like), isNull(plants.deletedAt))) : [];
  const people = q ? await db().select().from(customers).where(and(eq(customers.organizationId, session!.organizationId), ilike(customers.name, like))) : [];
  const chargeRows = q ? await db().select().from(charges).where(eq(charges.organizationId, session!.organizationId)) : [];
  return (
    <div>
      <PageHeader title="Busca" description={q ? `Resultados para “${q}”` : "Digite no campo do topo."} />
      {plantRows.map((plant) => <p key={plant.id}><Link href={`/usinas/${plant.id}`}>Usina · {plant.name}</Link></p>)}
      {people.map((person) => <p key={person.id}><Link href={`/clientes/${person.id}`}>Cliente · {person.name}</Link></p>)}
      {chargeRows.filter((charge) => String(charge.numberBilling).includes(q)).map((charge) => <p key={charge.id}><Link href={`/cobrancas/${charge.id}`}>Cobrança · {charge.numberBilling}</Link></p>)}
    </div>
  );
}
