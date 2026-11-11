import { and, eq, isNull } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { PlantMap } from "@/components/map";
import { db } from "@/db";
import { plants } from "@/db/schema";
import { readSession } from "@/lib/session";

export default async function MapaUsinasPage() {
  const session = await readSession();
  const rows = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNull(plants.deletedAt)));
  const points = rows.filter((plant) => plant.latitude && plant.longitude).map((plant) => ({ name: plant.name, lat: Number(plant.latitude), lng: Number(plant.longitude), href: `/usinas/${plant.id}` }));
  return (
    <div>
      <PageHeader title="Mapa das usinas" description={points.length ? `${points.length} usinas com latitude e longitude.` : "Nenhuma usina com latitude e longitude."} />
      <PlantMap points={points} />
    </div>
  );
}
