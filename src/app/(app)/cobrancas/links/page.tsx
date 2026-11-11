import { eq } from "drizzle-orm";
import { Field, Input, PageHeader, Select } from "@/components/ui";
import { db } from "@/db";
import { paymentLinks } from "@/db/schema";
import { brl } from "@/lib/format";
import { readSession } from "@/lib/session";
import { createLink } from "@/server/actions";

export default async function LinksPage() {
  const session = await readSession();
  const rows = await db().select().from(paymentLinks).where(eq(paymentLinks.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Links de pagamento" description="Somente Asaas. Nesta base o gateway está em modo simulado: o link é criado, sem cobrança real." />
      <form action={createLink} className="mb-6 grid gap-3 rounded-3xl border border-line bg-paper p-5 md:grid-cols-2">
        <Field label="Nome"><Input name="name" required /></Field>
        <Field label="Descrição"><Input name="description" /></Field>
        <Field label="Valor"><Input name="value" type="number" step="0.01" required /></Field>
        <Field label="Tipo"><Select name="kind"><option value="unica">Cobrança única</option><option value="assinatura_recorrente">Assinatura recorrente</option><option value="parcelada">Parcelada</option></Select></Field>
        <Field label="Parcelas"><Input name="installments" type="number" defaultValue="1" /></Field>
        <div className="flex items-end"><button className="rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Criar link</button></div>
      </form>
      {rows.map((link) => <p key={link.id} className="py-2">{link.name} · {link.kind} · {brl(link.value)} · <a className="text-leaf" href={link.url || "#"}>{link.url}</a></p>)}
      {!rows.length ? <p className="text-sm text-muted">Nenhum link ainda.</p> : null}
    </div>
  );
}
