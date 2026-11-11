import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { db } from "@/db";
import { investorRuleGroups } from "@/db/schema";
import { deleteRule, saveInvestorRule } from "@/server/record";

export default async function InvestidorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const creating = id === "nova";
  const [rule] = creating ? [] : await db().select().from(investorRuleGroups).where(eq(investorRuleGroups.id, id));
  if (!creating && !rule) notFound();
  return (
    <div>
      <PageHeader title={creating ? "Nova regra de investidor" : rule!.name} description="Três tipos de remuneração, receita realizada, dedução da geradora, agrupamento e dedução dinâmica." />
      <form action={saveInvestorRule} className="grid max-w-xl gap-4 rounded-3xl border border-line bg-paper p-5">
        {creating ? null : <input type="hidden" name="id" value={rule!.id} />}
        <Field label="Nome"><Input name="name" required defaultValue={rule?.name} /></Field>
        <Field label="Descrição"><Textarea name="description" defaultValue={rule?.description ?? ""} /></Field>
        <Field label="Tipo de remuneração"><Select name="type" defaultValue={rule?.type ?? "revenue_percentage"}><option value="fixed_per_kwh_injected">Valor fixo por kWh injetado</option><option value="fixed_per_kwh_compensated">Valor fixo por kWh compensado</option><option value="revenue_percentage">Porcentagem da receita</option></Select></Field>
        <Field label="Valor (% ou R$/kWh)"><Input name="value" required defaultValue={rule?.value ?? ""} /></Field>
        <Field label="Agrupamento"><Select name="grouping" defaultValue={rule?.grouping ?? "competence_month"}><option value="competence_month">Mês de competência</option><option value="payment_month">Mês de pagamento</option></Select></Field>
        <Field label="Dedução dinâmica"><Select name="dynamicDeduction" defaultValue={rule?.dynamicDeduction ?? "not_applicable"}><option value="not_applicable">Não se aplica</option><option value="fixed_value">Valor fixo</option><option value="percent_of_revenue">Percentual da receita</option></Select></Field>
        <label className="flex gap-2 text-sm"><input name="onlyRealizedRevenue" type="checkbox" defaultChecked={rule?.onlyRealizedRevenue ?? true} /> Só receita realizada</label>
        <label className="flex gap-2 text-sm"><input name="deductGeneratorBill" type="checkbox" defaultChecked={rule?.deductGeneratorBill} /> Deduzir fatura da unidade geradora</label>
        <button className="rounded-full bg-leaf px-5 py-2 font-semibold text-white" type="submit">Salvar</button>
      </form>
      {creating ? null : <form action={deleteRule} className="mt-3"><input type="hidden" name="kind" value="investidor" /><input type="hidden" name="id" value={rule!.id} /><button className="text-sm text-clay">Excluir</button></form>}
    </div>
  );
}
