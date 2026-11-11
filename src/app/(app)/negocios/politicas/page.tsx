import { eq } from "drizzle-orm";
import { Field, Input, PageHeader, Select } from "@/components/ui";
import { db } from "@/db";
import { commercialPolicies } from "@/db/schema";
import { readSession } from "@/lib/session";
import { savePolicy } from "@/server/record";

export default async function PoliticasPage() {
  const session = await readSession();
  const rows = await db().select().from(commercialPolicies).where(eq(commercialPolicies.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Políticas comerciais" description="Preço fixo ou fórmula sobre desconto, consumo médio ou tarifa. Desconto por pagamento antecipado nasce desligado." />
      <ul className="mb-4 text-sm">{rows.map((policy) => <li key={policy.id}>{policy.name} · {policy.pricingType} · base {policy.base || "—"} {policy.operation || ""} {policy.operand || policy.fixedPrice || ""}</li>)}</ul>
      <form action={savePolicy} className="grid max-w-xl gap-3 rounded-3xl border border-line bg-paper p-5">
        <Field label="Nome"><Input name="name" required /></Field>
        <Field label="Tipo"><Select name="pricingType"><option value="fixo">Fixo</option><option value="formula">Fórmula</option></Select></Field>
        <Field label="Preço fixo"><Input name="fixedPrice" /></Field>
        <Field label="Base da fórmula"><Select name="base"><option value="avg_consumption">Consumo médio</option><option value="full_tariff">Tarifa cheia</option><option value="compensation_tariff">Tarifa de compensação</option><option value="policy_discount">Desconto da política</option></Select></Field>
        <Field label="Operação"><Select name="operation"><option value="mul">Multiplicação</option><option value="add">Adição</option><option value="sub">Subtração</option><option value="div">Divisão</option></Select></Field>
        <Field label="Operando"><Input name="operand" /></Field>
        <label className="text-sm"><input name="bonusEnabled" type="checkbox" /> Bonificação</label>
        <Field label="Tipo da bonificação"><Select name="bonusType"><option value="percent">Percentual</option><option value="fixo">Fixo</option></Select></Field>
        <Field label="Valor da bonificação"><Input name="bonusValue" /></Field>
        <Field label="Desconto antecipado"><Select name="earlyType"><option value="">Desligado</option><option value="percent">Percentual</option><option value="fixo">Fixo</option></Select></Field>
        <Field label="Valor do desconto antecipado"><Input name="earlyValue" /></Field>
        <button className="rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Criar política</button>
      </form>
    </div>
  );
}
