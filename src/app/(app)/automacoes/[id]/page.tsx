import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { automationRuns, automations } from "@/db/schema";

export default async function AutomacaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [automation] = await db().select().from(automations).where(eq(automations.id, id));
  if (!automation) notFound();
  const runs = await db().select().from(automationRuns).where(eq(automationRuns.automationId, id));
  return (
    <div>
      <PageHeader title={automation.name} description={`${automation.triggerEntity} ${automation.triggerEvent} · ${automation.enabled ? "ativa" : "inativa"}`} />
      <Card><pre className="overflow-auto text-xs">{JSON.stringify(automation.steps, null, 2)}</pre></Card>
      <h2 className="mb-2 mt-6 font-semibold">Execuções</h2>
      {runs.map((run) => <p key={run.id} className="text-sm">{run.status} · {run.entityType}</p>)}
      {!runs.length ? <p className="text-sm text-muted">Nenhuma execução ainda.</p> : null}
    </div>
  );
}
