import { eq } from "drizzle-orm";
import { Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { db } from "@/db";
import { contracts, customers } from "@/db/schema";
import { deferredIntegrations } from "@/integrations/mail";
import { readSession } from "@/lib/session";
import { createContract } from "@/server/record";

export default async function ContratosPage() {
  const session = await readSession();
  const rows = await db().select().from(contracts).where(eq(contracts.organizationId, session!.organizationId));
  const people = await db().select().from(customers).where(eq(customers.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Contratos" description={deferredIntegrations.zapsign.message} />
      <form action={createContract} className="mb-6 grid gap-3 rounded-3xl border border-line bg-paper p-5 md:grid-cols-2">
        <Field label="Nome"><Input name="name" required /></Field>
        <Field label="Cliente"><Select name="customerId">{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</Select></Field>
        <Field label="Signatário"><Input name="signer" /></Field>
        <Field label="E-mail do signatário"><Input name="email" type="email" /></Field>
        <Field label="Descrição"><Textarea name="description" /></Field>
        <Field label="PDF"><Input name="file" type="file" accept="application/pdf" /></Field>
        <button className="rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Guardar contrato</button>
      </form>
      {rows.map((contract) => <p key={contract.id} className="py-1 text-sm">{contract.name} · {contract.status} {contract.fileUrl ? <a className="text-leaf" href={contract.fileUrl}>arquivo</a> : null}</p>)}
    </div>
  );
}
