import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { Mail, MessageCircle, UserRound } from "lucide-react";
import { db } from "@/db";
import { automations } from "@/db/schema";
import { readSession } from "@/lib/session";
import { toggleAutomation } from "@/server/actions";

const TABS = ["Tudo", "Ativas", "Email", "WhatsApp", "Contratos", "Negócios", "Atividades", "Chamados"];

export default async function AutomacoesPage() {
  const session = await readSession();
  const rows = await db().select().from(automations).where(and(eq(automations.organizationId, session!.organizationId), isNull(automations.deletedAt)));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Gerenciamento de automações</h1>
          <p className="text-xs text-muted">Configure automações para que a Cruz Energy faça o trabalho por você.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab, index) => (
          <span key={tab} className={`inline-flex h-8 items-center rounded-md px-2 text-xs ${index === 0 ? "bg-sky-100 font-bold text-brand" : "border border-border bg-card"}`}>{tab}</span>
        ))}
        <Link href="/automacoes/nova" className="ml-auto inline-flex h-8 items-center rounded-md bg-brand px-3 text-xs font-bold text-white">Criar automação</Link>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((automation) => (
          <article key={automation.id} className="rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-bold"><Link href={`/automacoes/${automation.id}`}>{automation.name}</Link></h2>
            <p className="mt-1 text-xs text-muted">{automation.triggerEntity} · {automation.triggerEvent}</p>
            <div className="my-4 flex justify-center text-slate-400"><UserRound size={18} /></div>
            <div className="flex items-center justify-between">
              <form action={toggleAutomation}>
                <input type="hidden" name="id" value={automation.id} />
                <input type="hidden" name="enabled" value={String(automation.enabled)} />
                <button className="text-xs text-muted" type="submit">{automation.enabled ? "Ativa" : "Inativa"}</button>
              </form>
              <Link href={`/automacoes/${automation.id}`} className="rounded-md bg-brand px-3 py-1 text-xs font-bold text-white">Editar</Link>
            </div>
          </article>
        ))}
      </div>
      <div>
        <h2 className="text-sm font-bold">Modelos</h2>
        <p className="mb-3 text-xs text-muted">Comece mais rápido usando um dos modelos. Você pode personalizar o modelo depois de criar a automação.</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["Preparação do negócio", "Executar ao criar um negócio"],
            ["Mensagem de cobrança vencida", "Executar ao atualizar uma cobrança"],
            ["Relatório de economia mensal", "Executar de forma agendada"],
          ].map(([title, body]) => (
            <article key={title} className="rounded-lg border border-border bg-card p-4">
              <h3 className="text-sm font-bold">{title}</h3>
              <p className="mt-1 text-xs text-muted">{body}</p>
              <div className="my-4 flex items-center justify-center gap-2 text-slate-400"><Mail size={14} /> <MessageCircle size={14} /></div>
              <Link href="/automacoes/nova" className="inline-flex rounded-md bg-brand px-3 py-1 text-xs font-bold text-white">Usar modelo</Link>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
