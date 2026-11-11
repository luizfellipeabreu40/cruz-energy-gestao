import Link from "next/link";
import { eq } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { deals, pipelinePhases, pipelines } from "@/db/schema";
import { brl } from "@/lib/format";
import { readSession } from "@/lib/session";
import { createDeal, moveDeal } from "@/server/actions";

export default async function NegociosPage() {
  const session = await readSession();
  const pipes = await db().select().from(pipelines).where(eq(pipelines.organizationId, session!.organizationId));
  const phases = await db().select().from(pipelinePhases);
  const rows = await db().select().from(deals).where(eq(deals.organizationId, session!.organizationId));
  const first = pipes[0];
  const firstPhase = phases.find((phase) => phase.pipelineId === first?.id);
  return (
    <div>
      <PageHeader title="Negócios" description="Funil de O&M e leads da página de captação. Os nomes das etapas são padrão configurável (Q-85)." />
      <form action={createDeal} className="mb-4 flex flex-wrap gap-2">
        <input name="name" placeholder="Nome do negócio" required className="rounded-xl border border-line px-3 py-2" />
        <input name="amount" type="number" step="0.01" placeholder="Valor" className="rounded-xl border border-line px-3 py-2" />
        <input type="hidden" name="pipelineId" value={first?.id} />
        <input type="hidden" name="phaseId" value={firstPhase?.id} />
        <button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Criar</button>
      </form>
      {pipes.map((pipe) => (
        <div key={pipe.id} className="mb-6">
          <h2 className="mb-2 font-semibold text-pine">{pipe.name}</h2>
          <div className="grid gap-3 md:grid-cols-4">
            {phases.filter((phase) => phase.pipelineId === pipe.id).sort((a, b) => a.sortOrder - b.sortOrder).map((phase) => (
              <Card key={phase.id}>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{phase.name}</h3>
                {rows.filter((deal) => deal.phaseId === phase.id).map((deal) => (
                  <div key={deal.id} className="mt-3 rounded-2xl bg-sand p-3 text-sm">
                    <Link className="font-semibold" href={`/negocios/${deal.id}`}>{deal.name}</Link>
                    <p>{brl(deal.amount)} · {deal.status}</p>
                    <form action={moveDeal} className="mt-2">
                      <input type="hidden" name="id" value={deal.id} />
                      <select name="phaseId" defaultValue={deal.phaseId} className="w-full rounded-lg border border-line bg-paper px-2 py-1 text-xs">
                        {phases.filter((item) => item.pipelineId === pipe.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      <select name="status" defaultValue={deal.status} className="mt-1 w-full rounded-lg border border-line bg-paper px-2 py-1 text-xs">
                        <option value="OPEN">Aberto</option><option value="WON">Ganho</option><option value="LOST">Perdido</option>
                      </select>
                      <button className="mt-1 text-xs font-semibold text-leaf" type="submit">Mover</button>
                    </form>
                  </div>
                ))}
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
