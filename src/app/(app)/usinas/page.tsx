import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Badge, ButtonLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { plants } from "@/db/schema";
import { PLANT_STATUS_LABEL } from "@/domain/labels";
import { kwhLabel } from "@/lib/format";
import { readSession } from "@/lib/session";
import { syncNow } from "@/server/actions";
import { bulkPlants, importPortalPlants } from "@/server/record";

export default async function UsinasPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNull(plants.deletedAt)));
  const visible = rows.filter((plant) => !plant.mergedIntoId);
  const filtered = status ? visible.filter((plant) => plant.status === status) : visible;
  return (
    <div>
      <PageHeader title="Usinas" description="Monitoramento Solplanet em modo simulado, com geração, PR e plano da usina." actions={<><ButtonLink href="/usinas/nova">Nova usina</ButtonLink><ButtonLink href="/usinas/mapa" variant="outline">Mapa</ButtonLink><form action={importPortalPlants}><button className="rounded-full border border-line bg-paper px-4 py-2 text-sm font-semibold" type="submit">Importar do portal</button></form><form action={syncNow}><button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Sincronizar</button></form></>} />
      <form action={bulkPlants}>
      <div className="mb-3 flex flex-wrap gap-2">
        <button name="bulk" value="excluir" className="rounded-full border border-line px-3 py-1 text-sm">Excluir selecionadas</button>
        <button name="bulk" value="plano" className="rounded-full border border-line px-3 py-1 text-sm">Marcar plano SPE</button>
        <input type="hidden" name="plan" value="spe" />
        <input name="tag" placeholder="Tag em massa" className="rounded-full border border-line px-3 py-1 text-sm" />
        <button name="bulk" value="tag" className="rounded-full border border-line px-3 py-1 text-sm">Aplicar tag</button>
      </div>
      <div className="table-wrap rounded-3xl border border-line bg-paper">
        <table className="data">
          <thead><tr><th></th><th>Nome</th><th>Local</th><th>Plano</th><th>kWp</th><th>1D</th><th>30D</th><th>PR mês</th><th>Status</th><th>Portal</th></tr></thead>
          <tbody>
            {filtered.map((plant) => (
              <tr key={plant.id}>
                <td><input type="checkbox" name="id" value={plant.id} /></td>
                <td><Link className="font-semibold text-pine" href={`/usinas/${plant.id}`}>{plant.name}</Link> <Link className="text-xs text-leaf" href={`/usinas/${plant.id}/editar`}>editar</Link></td>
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
      </form>
    </div>
  );
}
