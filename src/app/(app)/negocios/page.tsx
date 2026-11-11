import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deals, pipelinePhases, pipelines, users } from "@/db/schema";
import { brl, dateBr } from "@/lib/format";
import { readSession } from "@/lib/session";
import { createDeal, moveDeal } from "@/server/actions";
import { Avatar } from "@/components/ui";

export default async function NegociosPage({ searchParams }: { searchParams: Promise<{ status?: string; pipeline?: string }> }) {
  const { status = "OPEN", pipeline } = await searchParams;
  const session = await readSession();
  const pipes = await db().select().from(pipelines).where(eq(pipelines.organizationId, session!.organizationId));
  const phases = await db().select().from(pipelinePhases);
  const rows = await db().select().from(deals).where(eq(deals.organizationId, session!.organizationId));
  const people = await db().select().from(users).where(eq(users.organizationId, session!.organizationId));
  const current = pipes.find((pipe) => pipe.id === pipeline) || pipes[0];
  const firstPhase = phases.find((phase) => phase.pipelineId === current?.id);
  const visible = rows.filter((deal) => (!current || deal.pipelineId === current.id) && (!status || deal.status === status));
  const count = (value: string) => rows.filter((deal) => deal.pipelineId === current?.id && deal.status === value).length;
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Your deals</h1>
          <p className="text-xs text-muted">Total de {visible.length} negócios{current ? <> em <span className="text-brand">{current.name}</span></> : null}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <form action="/negocios">
            <select name="pipeline" defaultValue={current?.id} className="h-8 rounded-md border border-border bg-card px-2" onChange={undefined}>
              {pipes.map((pipe) => <option key={pipe.id} value={pipe.id}>{pipe.name}</option>)}
            </select>
            <button className="ml-2 h-8 rounded-md border border-border px-2">Ver</button>
          </form>
          {[["OPEN", "Open"], ["WON", "Won"], ["LOST", "Lost"]].map(([value, label]) => (
            <Link key={value} href={`/negocios?pipeline=${current?.id || ""}&status=${value}`} className={`rounded-full px-2 py-1 ${status === value ? "bg-secondary font-bold" : ""}`}>{label} ({count(value)})</Link>
          ))}
        </div>
      </div>
      <form action={createDeal} className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <input name="name" placeholder="Nome do negócio" required className="h-8 rounded-md border border-border px-2 text-xs" />
        <input name="amount" type="number" step="0.01" placeholder="Valor" className="h-8 w-28 rounded-md border border-border px-2 text-xs" />
        <input type="hidden" name="pipelineId" value={current?.id || ""} />
        <input type="hidden" name="phaseId" value={firstPhase?.id || ""} />
        <button className="h-8 rounded-md bg-brand px-3 text-xs font-bold text-white">Create deal +</button>
      </form>
      <div className="table-wrap mt-3">
        <table className="data">
          <thead><tr><th></th><th>Name</th><th>Phase</th><th>Value</th><th>Início da negociação</th><th>Previsão de fechamento</th><th>Assignee</th></tr></thead>
          <tbody>
            {visible.map((deal) => {
              const owner = people.find((person) => person.id === deal.assigneeUserId);
              return (
                <tr key={deal.id}>
                  <td><input type="checkbox" /></td>
                  <td><Link className="font-bold" href={`/negocios/${deal.id}`}>{deal.name}</Link></td>
                  <td>
                    <form action={moveDeal} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={deal.id} />
                      <select name="phaseId" defaultValue={deal.phaseId} className="h-7 rounded border border-border bg-card px-1 text-xs">
                        {phases.filter((item) => item.pipelineId === deal.pipelineId).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      <input type="hidden" name="status" value={deal.status} />
                      <button className="text-[11px] font-bold text-brand">Mover</button>
                    </form>
                  </td>
                  <td>{brl(deal.amount)}</td>
                  <td>{dateBr(deal.startDate)}</td>
                  <td>{dateBr(deal.estimatedClosingDate)}</td>
                  <td>{owner ? <Avatar name={owner.name} /> : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
