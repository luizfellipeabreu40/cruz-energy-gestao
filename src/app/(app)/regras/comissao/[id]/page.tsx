import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { db } from "@/db";
import { commissionRuleGroups } from "@/db/schema";
import { deleteRule, saveCommissionRule } from "@/server/record";

const TYPES = [
  ["fixed", "Valor fixo"],
  ["percent", "Percentual"],
  ["not_applicable", "Não se aplica"],
  ["account_default", "Padrão da conta"],
] as const;

export default async function ComissaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const creating = id === "nova";
  const [rule] = creating ? [] : await db().select().from(commissionRuleGroups).where(eq(commissionRuleGroups.id, id));
  if (!creating && !rule) notFound();
  return (
    <div>
      <PageHeader title={creating ? "Nova regra de comissão" : rule!.name} description="Primeira cobrança e recorrentes. Não há campo de duração: a recorrência segue sem prazo." />
      <form action={saveCommissionRule} className="grid max-w-xl gap-4 rounded-3xl border border-line bg-paper p-5">
        {creating ? null : <input type="hidden" name="id" value={rule!.id} />}
        <Field label="Nome"><Input name="name" required defaultValue={rule?.name} /></Field>
        <Field label="Descrição"><Textarea name="description" defaultValue={rule?.description ?? ""} /></Field>
        <Field label="Primeira cobrança"><Select name="firstType" defaultValue={rule?.firstType}>{TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        <Field label="Valor da primeira"><Input name="firstValue" defaultValue={rule?.firstValue ?? "0"} /></Field>
        <Field label="Recorrentes"><Select name="recurringType" defaultValue={rule?.recurringType}>{TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        <Field label="Valor recorrente"><Input name="recurringValue" defaultValue={rule?.recurringValue ?? "0"} /></Field>
        <button className="rounded-full bg-leaf px-5 py-2 font-semibold text-white" type="submit">Salvar</button>
      </form>
      {creating ? null : <form action={deleteRule} className="mt-3"><input type="hidden" name="kind" value="comissao" /><input type="hidden" name="id" value={rule!.id} /><button className="text-sm text-clay">Excluir</button></form>}
    </div>
  );
}
