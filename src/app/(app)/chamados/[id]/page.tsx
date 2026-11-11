import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { financialEntries, tickets, timelineEvents } from "@/db/schema";
import { brl } from "@/lib/format";
import { addFinancialEntry } from "@/server/actions";

export default async function ChamadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [ticket] = await db().select().from(tickets).where(eq(tickets.id, id));
  if (!ticket) notFound();
  const entries = await db().select().from(financialEntries).where(eq(financialEntries.ticketId, id));
  const events = await db().select().from(timelineEvents).where(eq(timelineEvents.entityId, id));
  return (
    <div>
      <PageHeader title={ticket.title} description={`${ticket.type} · ${ticket.status} · prioridade ${ticket.priority}`} />
      <Card><p>{ticket.description}</p><p className="mt-2 text-sm text-muted">No relatório do investidor: {ticket.showInInvestorReport ? "sim" : "não"}</p></Card>
      <h2 className="mb-2 mt-6 font-semibold">Linha do tempo</h2>
      {events.map((event) => <p key={event.id} className="text-sm">{event.title}{event.body ? ` · ${event.body}` : ""}</p>)}
      {!events.length ? <p className="text-sm text-muted">O chamado novo e cada lançamento aparecem aqui.</p> : null}
      <h2 className="mb-2 mt-6 font-semibold">Lançamentos</h2>
      {entries.map((entry) => <p key={entry.id}>{entry.kind} · {brl(entry.value)} · {entry.description}</p>)}
      <form action={addFinancialEntry} className="mt-4 grid gap-2 md:grid-cols-2">
        <input type="hidden" name="ticketId" value={id} />
        <select name="kind" className="rounded-xl border border-line px-3 py-2"><option value="despesa">Despesa</option><option value="ganho">Ganho</option></select>
        <input name="value" type="number" step="0.01" required className="rounded-xl border border-line px-3 py-2" />
        <input name="month" defaultValue="2026-10" className="rounded-xl border border-line px-3 py-2" />
        <input name="description" placeholder="Descrição" className="rounded-xl border border-line px-3 py-2" />
        <button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Lançar</button>
      </form>
    </div>
  );
}
