import Link from "next/link";
import { eq, isNull, and } from "drizzle-orm";
import { Badge, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { automations } from "@/db/schema";
import { readSession } from "@/lib/session";
import { toggleAutomation } from "@/server/actions";

export default async function AutomacoesPage() {
  const session = await readSession();
  const rows = await db().select().from(automations).where(and(eq(automations.organizationId, session!.organizationId), isNull(automations.deletedAt)));
  return (
    <div>
      <PageHeader title="Automações" description="Gatilho por evento ou agenda. Passos de ação, condição e atraso. WhatsApp fica registrado e não envia." actions={<Link className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" href="/automacoes/nova">Nova</Link>} />
      <div className="space-y-3">
        {rows.map((automation) => (
          <div key={automation.id} className="flex items-center justify-between rounded-3xl border border-line bg-paper px-4 py-3">
            <div>
              <Link className="font-semibold text-pine" href={`/automacoes/${automation.id}`}>{automation.name}</Link>
              <p className="text-sm text-muted">{automation.triggerKind} · {automation.triggerEntity} · {automation.triggerEvent} · {automation.steps?.length || 0} passos</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={automation.enabled ? "mist" : "sand"}>{automation.enabled ? "Ativa" : "Inativa"}</Badge>
              <form action={toggleAutomation}><input type="hidden" name="id" value={automation.id} /><input type="hidden" name="enabled" value={String(automation.enabled)} /><button className="text-sm font-semibold text-leaf">{automation.enabled ? "Desligar" : "Ligar"}</button></form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
