import { eq } from "drizzle-orm";
import { Card, PageHeader, Textarea } from "@/components/ui";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { deferredIntegrations } from "@/integrations/mail";
import { readSession } from "@/lib/session";
import { replyInbox } from "@/server/actions";
import { suggestReply } from "@/server/record";

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ sugestao?: string; conversa?: string }> }) {
  const params = await searchParams;
  const session = await readSession();
  const threads = await db().select().from(conversations).where(eq(conversations.organizationId, session!.organizationId));
  const all = threads.length ? await db().select().from(messages) : [];
  return (
    <div>
      <PageHeader title="Inbox" description="E-mail da operação. WhatsApp e Instagram não estão configurados. O agente de IA sugere, não responde sozinho (Q-62)." />
      <p className="mb-4 text-sm text-muted">{deferredIntegrations.whatsapp.message} {deferredIntegrations.instagram.message}</p>
      {threads.map((thread) => (
        <Card key={thread.id} className="mb-4">
          <h2 className="font-semibold">{thread.subject}</h2>
          <p className="text-xs text-muted">Canal {thread.channel} · confirmação de leitura {thread.readReceipt ? "ligada" : "desligada"} · resposta automática {thread.autoReply ? "ligada" : "desligada"}</p>
          <div className="mt-3 space-y-2">
            {all.filter((message) => message.conversationId === thread.id).map((message) => <p key={message.id} className={`rounded-2xl px-3 py-2 text-sm ${message.direction === "in" ? "bg-sand" : "bg-mist"}`}>{message.body}</p>)}
          </div>
          <form action={suggestReply} className="mt-3">
            <input type="hidden" name="id" value={thread.id} />
            <input type="hidden" name="name" value={thread.subject || ""} />
            <input type="hidden" name="subject" value={thread.subject || ""} />
            <button className="text-sm font-semibold text-leaf" type="submit">Sugerir resposta</button>
          </form>
          <form action={replyInbox} className="mt-3">
            <input type="hidden" name="id" value={thread.id} />
            <Textarea name="body" rows={3} placeholder="Responder por e-mail" required defaultValue={params.conversa === thread.id ? params.sugestao : undefined} />
            <button className="mt-2 rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Enviar</button>
          </form>
        </Card>
      ))}
    </div>
  );
}
