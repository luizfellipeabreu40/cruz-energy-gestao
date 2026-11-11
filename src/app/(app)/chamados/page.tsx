import Link from "next/link";
import { eq } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { plants, tickets } from "@/db/schema";
import { TICKET_STATUSES, TICKET_TYPES } from "@/domain/labels";
import { readSession } from "@/lib/session";
import { createTicket } from "@/server/actions";

export default async function ChamadosPage() {
  const session = await readSession();
  const rows = await db().select().from(tickets).where(eq(tickets.organizationId, session!.organizationId));
  const plantRows = await db().select().from(plants).where(eq(plants.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Chamados" description="Aberto, em andamento e concluído. Lançamentos financeiros alimentam o relatório do investidor." />
      <form action={createTicket} className="mb-4 grid gap-2 rounded-3xl border border-line bg-paper p-4 md:grid-cols-2">
        <input name="title" required placeholder="Título" className="rounded-xl border border-line px-3 py-2" />
        <select name="type" className="rounded-xl border border-line px-3 py-2">{TICKET_TYPES.map((type) => <option key={type}>{type}</option>)}</select>
        <select name="plantId" className="rounded-xl border border-line px-3 py-2">{plantRows.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}</select>
        <select name="priority" className="rounded-xl border border-line px-3 py-2"><option value="LOW">Baixa</option><option value="MEDIUM">Média</option><option value="HIGH">Alta</option></select>
        <textarea name="description" placeholder="Descrição" className="rounded-xl border border-line px-3 py-2 md:col-span-2" />
        <label className="text-sm"><input name="investor" type="checkbox" /> Exibir no relatório do investidor</label>
        <button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Abrir chamado</button>
      </form>
      <div className="grid gap-3 md:grid-cols-3">
        {TICKET_STATUSES.map((status) => (
          <Card key={status.value}><h2 className="font-semibold">{status.label}</h2>{rows.filter((ticket) => ticket.status === status.value).map((ticket) => <p key={ticket.id} className="mt-2"><Link href={`/chamados/${ticket.id}`}>{ticket.title}</Link><span className="block text-xs text-muted">{ticket.type}</span></p>)}</Card>
        ))}
      </div>
    </div>
  );
}
