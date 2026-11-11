import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { db } from "@/db";
import { billingRuleGroups, organizations } from "@/db/schema";
import { BILLING_KIND_LABEL, DUE_DATE_LABEL } from "@/domain/labels";
import { LAW_14300_NOTICE_PLACEHOLDER } from "@/domain/cruz-rules";
import { readSession } from "@/lib/session";
import { settingsOf } from "@/server/map";
import { deleteRule, saveBillingRule } from "@/server/record";

export default async function EditarCobrancaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const creating = id === "nova";
  const [rule] = creating ? [] : await db().select().from(billingRuleGroups).where(eq(billingRuleGroups.id, id));
  if (!creating && !rule) notFound();
  const session = await readSession();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, session!.organizationId));
  const notice = settingsOf(org?.settings).law14300Notice || LAW_14300_NOTICE_PLACEHOLDER;
  return (
    <div>
      <PageHeader title={creating ? "Novo grupo de cobrança" : rule!.name} description="Cada interruptor e cada número do grupo pode ser editado aqui." />
      {erro ? <p className="mb-3 text-sm text-clay">{erro}</p> : null}
      <form action={saveBillingRule} data-testid="billing-rule-form" className="grid gap-4 rounded-3xl border border-line bg-paper p-5 md:grid-cols-2">
        {creating ? null : <input type="hidden" name="id" value={rule!.id} />}
        <Field label="Nome"><Input data-testid="rule-name" name="name" required defaultValue={rule?.name} /></Field>
        <Field label="Descrição"><Textarea name="description" defaultValue={rule?.description ?? ""} /></Field>
        <Field label="Tipo de cobrança"><Select name="billingKind" defaultValue={rule?.billingKind ?? "unified"}>{Object.entries(BILLING_KIND_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        <Field label="Vencimento"><Select name="dueDateType" defaultValue={rule?.dueDateType ?? "days_before"}>{Object.entries(DUE_DATE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        <Field label="Dias ou dia fixo (vazio = zero)"><Input name="dueDays" type="number" defaultValue={rule?.dueDays ?? ""} /></Field>
        <Field label="Tarifa HFP fixa"><Input name="fixedTariffHfp" defaultValue={rule?.fixedTariffHfp ?? ""} /></Field>
        <Field label="Tarifa HP fixa"><Input name="fixedTariffHp" defaultValue={rule?.fixedTariffHp ?? ""} /></Field>
        <Field label="Juros (%)"><Input name="interestPct" defaultValue={rule?.interestPct ?? "1"} /></Field>
        <Field label="Tipo de multa"><Select name="fineType" defaultValue={rule?.fineType ?? "percent"}><option value="percent">Porcentagem</option><option value="fixed">Valor fixo</option></Select></Field>
        <Field label="Valor da multa"><Input name="fineValue" defaultValue={rule?.fineValue ?? "2"} /></Field>
        <Field label="Tarifa específica"><Input name="specificTariffValue" defaultValue={rule?.specificTariffValue ?? ""} /></Field>
        <Field label="Custo adicional"><Select name="additionalCostType" defaultValue={rule?.additionalCostType ?? "none"}><option value="none">Nenhum</option><option value="fixed">Valor fixo em reais</option></Select></Field>
        <Field label="Valor do custo adicional"><Input name="additionalCostValue" defaultValue={rule?.additionalCostValue ?? "0"} /></Field>
        <Field label="Plataforma"><Select name="paymentPlatform" defaultValue={rule?.paymentPlatform ?? "ASAAS"}><option value="ASAAS">ASAAS</option></Select></Field>
        <div className="grid gap-2 text-sm md:col-span-2">
          <label className="flex gap-2"><input name="unifyByCustomer" type="checkbox" defaultChecked={rule?.unifyByCustomer} /> Unificar UCs do mesmo cliente (além do tipo escolhido)</label>
          <label className="flex gap-2"><input name="fixedTariffEnabled" type="checkbox" defaultChecked={rule?.fixedTariffEnabled ?? true} /> Tarifa HFP fixa ligada</label>
          <label className="flex gap-2"><input name="gd2Discount" type="checkbox" defaultChecked={rule?.gd2Discount} /> Desconto GD II</label>
          <p className="text-xs text-muted">{notice}</p>
          <label className="flex gap-2"><input name="generatorUnitRule" type="checkbox" defaultChecked={rule?.generatorUnitRule} /> Regra da unidade geradora</label>
          <p className="text-xs text-muted">{notice}</p>
          <label className="flex gap-2"><input name="attachUtilityBill" type="checkbox" defaultChecked={rule?.attachUtilityBill} /> Anexar fatura da concessionária</label>
          <label className="flex gap-2"><input name="pisCofinsExemption" type="checkbox" defaultChecked={rule?.pisCofinsExemption} /> Isenção de PIS/COFINS</label>
          <label className="flex gap-2"><input name="billOnTotalInvoiceValue" type="checkbox" defaultChecked={rule?.billOnTotalInvoiceValue} /> Baseada no valor total da fatura</label>
          <label className="flex gap-2"><input name="fullTariffWithoutIcmsExemption" type="checkbox" defaultChecked={rule?.fullTariffWithoutIcmsExemption} /> Tarifa cheia (sem isenção de ICMS)</label>
          <label className="flex gap-2"><input name="noDiscountDuringGrace" type="checkbox" defaultChecked={rule?.noDiscountDuringGrace} /> Sem desconto durante a carência</label>
          <label className="flex gap-2"><input name="specificTariffEnabled" type="checkbox" defaultChecked={rule?.specificTariffEnabled} /> Tarifa específica, sem desconto extra</label>
          <label className="flex gap-2"><input name="tariffWithoutFlag" type="checkbox" defaultChecked={rule?.tariffWithoutFlag} /> Tarifa sem bandeira</label>
        </div>
        <button data-testid="rule-save" className="rounded-full bg-leaf px-5 py-2 font-semibold text-white" type="submit">Salvar grupo</button>
      </form>
      {creating ? null : (
        <form action={deleteRule} className="mt-3"><input type="hidden" name="kind" value="cobranca" /><input type="hidden" name="id" value={rule!.id} /><button className="text-sm text-clay">Excluir grupo</button></form>
      )}
    </div>
  );
}
