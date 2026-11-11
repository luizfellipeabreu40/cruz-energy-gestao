import { and, eq, isNull } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { PlantMap } from "@/components/map";
import { db } from "@/db";
import { plants } from "@/db/schema";
import { plantMarkers } from "@/domain/city-centers";
import { readSession } from "@/lib/session";

export default async function MapaUsinasPage() {
  const session = await readSession();
  const rows = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNull(plants.deletedAt)));
  const points = plantMarkers(rows.filter((plant) => !plant.mergedIntoId).map((plant) => ({
    id: plant.id,
    name: plant.name,
    city: plant.city,
    latitude: plant.latitude == null || plant.latitude === "" ? null : Number(plant.latitude),
    longitude: plant.longitude == null || plant.longitude === "" ? null : Number(plant.longitude),
    href: `/usinas/${plant.id}`,
    approximateStored: plant.customFields?.localAproximado === "centro da cidade",
  })));
  return (
    <div>
      <PageHeader title="Mapa das usinas" description={points.length ? `${points.length} usinas no mapa.` : "Nenhuma usina com cidade reconhecida ou coordenada."} />
      <PlantMap points={points} />
    </div>
  );
}
