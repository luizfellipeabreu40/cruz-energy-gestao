import { and, eq, isNull } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, energyCreditSources, plants } from "@/db/schema";
import { rateioAvailability } from "@/domain/rateio";
import { readSession } from "@/lib/session";
import { num } from "@/server/map";

export default async function DistribuicaoPage() {
  const session = await readSession();
  const plantRows = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNull(plants.deletedAt)));
  const ucs = await db().select().from(consumerUnits).where(eq(consumerUnits.organizationId, session!.organizationId));
  const sources = await db().select().from(energyCreditSources);
  return (
    <div>
      <PageHeader title="Distribuição" description="Grafo do mês: usina, unidade geradora e percentual de cada beneficiária." />
      <div className="grid gap-4">
        {plantRows.map((plant) => {
          const local = ucs.filter((uc) => uc.plantId === plant.id);
          const generator = local.find((uc) => uc.unidadeGeradora);
          const allocated = sources.filter((source) => source.generatorUnitId === generator?.id && source.consumerUnitId !== generator?.id).map((source) => num(source.percentage));
          const availability = rateioAvailability(allocated);
          return (
            <Card key={plant.id}>
              <h2 className="text-lg font-semibold text-pine">{plant.name}</h2>
              <p className="text-sm text-muted">Rateio usado {availability.used}% · disponível {availability.available}%{availability.exceeds ? " · acima de 100%" : ""}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="rounded-2xl bg-pine px-4 py-3 text-sand">{generator?.nome || "Sem geradora"}</div>
                {local.filter((uc) => !uc.unidadeGeradora).map((uc) => {
                  const source = sources.find((item) => item.consumerUnitId === uc.id);
                  return <div key={uc.id} className="rounded-2xl border border-line px-4 py-3">{uc.nome}<div className="text-sm text-leaf">{source?.percentage ?? uc.compensationPercentage ?? 0}%</div></div>;
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
