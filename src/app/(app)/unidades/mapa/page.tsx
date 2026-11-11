import { and, eq, isNull } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { PlantMap } from "@/components/map";
import { db } from "@/db";
import { consumerUnits } from "@/db/schema";
import { readSession } from "@/lib/session";

export default async function MapaUcPage() {
  const session = await readSession();
  const rows = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session!.organizationId), isNull(consumerUnits.deletedAt)));
  const points = rows.flatMap((uc) => {
    if (uc.latitude == null || uc.longitude == null) return [];
    const lat = Number(uc.latitude);
    const lng = Number(uc.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [{ name: uc.nome, lat, lng, href: `/unidades/${uc.id}` }];
  });
  return <div><PageHeader title="Mapa das unidades" description={points.length ? `${points.length} unidades com latitude e longitude.` : "Nenhuma unidade com latitude e longitude."} /><PlantMap points={points} /></div>;
}
