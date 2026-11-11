import { and, eq, isNull } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { PlantMap } from "@/components/map";
import { db } from "@/db";
import { consumerUnits, customers } from "@/db/schema";
import { readSession } from "@/lib/session";

export default async function MapaUcPage() {
  const session = await readSession();
  const rows = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session!.organizationId), isNull(consumerUnits.deletedAt)));
  const people = await db().select().from(customers);
  const points = rows.map((uc, index) => {
    const customer = people.find((person) => person.id === uc.customerId);
    const lat = Number(uc.latitude || customer?.latitude || -16.68 - index * 0.02);
    const lng = Number(uc.longitude || customer?.longitude || -49.25 + index * 0.03);
    return { name: uc.nome, lat, lng, href: `/unidades/${uc.id}` };
  });
  return <div><PageHeader title="Mapa das unidades" description="Quando a UC não tem coordenada, o mapa usa um ponto aproximado da cidade para a demonstração." /><PlantMap points={points} /></div>;
}
