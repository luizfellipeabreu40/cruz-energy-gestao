import { and, eq, isNull } from "drizzle-orm";
import { DashboardHome } from "@/components/dashboard";
import { db } from "@/db";
import { pipelines, plants } from "@/db/schema";
import { equivalences } from "@/domain/savings";
import { readSession } from "@/lib/session";

export default async function PainelPage() {
  const session = await readSession();
  const orgId = session!.organizationId;
  const plantRows = session!.role === "cliente"
    ? []
    : await db().select().from(plants).where(and(eq(plants.organizationId, orgId), isNull(plants.deletedAt)));
  const visible = plantRows.filter((plant) => !plant.mergedIntoId);
  const pipes = await db().select().from(pipelines).where(eq(pipelines.organizationId, orgId));
  const powerKw = visible.reduce((acc, plant) => acc + Number(plant.powerKwp || 0), 0);
  const today = visible.reduce((acc, plant) => acc + Number(plant.production1d || 0), 0);
  const total = visible.reduce((acc, plant) => acc + Number(plant.production12m || 0), 0);
  const green = equivalences(total);
  return (
    <DashboardHome
      plants={visible.map((plant) => ({
        id: plant.id,
        name: plant.name,
        city: plant.city || "",
        state: plant.state || "",
        lat: plant.latitude == null || plant.latitude === "" ? null : Number(plant.latitude),
        lng: plant.longitude == null || plant.longitude === "" ? null : Number(plant.longitude),
        approximateStored: plant.customFields?.localAproximado === "centro da cidade",
        plan: plant.plan,
        powerKwp: Number(plant.powerKwp || 0),
        production1d: Number(plant.production1d || 0),
        production12m: Number(plant.production12m || 0),
        status: plant.status,
        photoUrl: plant.photoUrl,
      }))}
      powerMwp={powerKw / 1000}
      todayMwh={today / 1000}
      totalKwh={total}
      trees={green.trees}
      co2Tonnes={Number(green.kgCo2) / 1000}
      km={Number(green.kmAvoided)}
      views={["Vendas", ...pipes.map((pipe) => pipe.name)]}
    />
  );
}
