import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Badge, ButtonLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { plants } from "@/db/schema";
import { PLANT_STATUS_LABEL } from "@/domain/labels";
import { kwhLabel } from "@/lib/format";
import { readSession } from "@/lib/session";
import { syncNow } from "@/server/actions";

export default async function UsinasPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNull(plants.deletedAt)));
  const filtered = status ? rows.filter((plant) => plant.status === status) : rows;
  return (
    <div>
      <PageHeader title="Usinas" description="Monitoramento Solplanet em modo simulado, com geração, PR e plano da usina." actions={<><ButtonLink href="/usinas/mapa" variant="outline">Mapa</ButtonLink><form action={syncNow}><button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Sincronizar</button></form></>} />
      <div className="table-wrap rounded-3xl border border-line bg-paper">
        <table className="data">
          <thead><tr><th>Nome</th><th>Local</th><th>Plano</th><th>kWp</th><th>1D</th><th>30D</th><th>PR mês</th><th>Status</th><th>Portal</th></tr></thead>
          <tbody>
            {filtered.map((plant) => (
              <tr key={plant.id}>
                <td><Link className="font-semibold text-pine" href={`/usinas/${plant.id}`}>{plant.name}</Link></td>
                <td>{plant.city}/{plant.state}</td>
                <td className="uppercase">{plant.plan}</td>
                <td>{plant.powerKwp}</td>
                <td>{kwhLabel(plant.production1d)}</td>
                <td>{kwhLabel(plant.production30d)}</td>
                <td>{plant.performanceRatioMonth ?? "—"}%</td>
                <td><Badge tone={plant.status === "normal" ? "mist" : "amber"}>{PLANT_STATUS_LABEL[plant.status]}</Badge></td>
                <td>{plant.portal || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
