import Link from "next/link";
import { eq, isNull, and } from "drizzle-orm";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { billingRuleGroups, commissionRuleGroups, investorRuleGroups } from "@/db/schema";
import { BILLING_KIND_LABEL, DUE_DATE_LABEL } from "@/domain/labels";
import { LAW_14300_NOTICE_PLACEHOLDER } from "@/domain/cruz-rules";
import { readSession } from "@/lib/session";
import { duplicateRule } from "@/server/actions";

export default async function RegrasPage() {
  const session = await readSession();
  const billing = await db().select().from(billingRuleGroups).where(and(eq(billingRuleGroups.organizationId, session!.organizationId), isNull(billingRuleGroups.deletedAt)));
  const investors = await db().select().from(investorRuleGroups).where(eq(investorRuleGroups.organizationId, session!.organizationId));
  const commissions = await db().select().from(commissionRuleGroups).where(eq(commissionRuleGroups.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Regras de cobrança e remuneração" description="Configure regras de cobranças, juros e multas a seus clientes e regras de remuneração de investidores." actions={<><ButtonLink href="/regras/cobranca/nova">Nova cobrança</ButtonLink><ButtonLink href="/regras/investidor/nova" variant="outline">Novo investidor</ButtonLink><ButtonLink href="/regras/comissao/nova" variant="outline">Nova comissão</ButtonLink></>} />
      <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-100">
        <p className="font-bold">Grupos de regras</p>
        <p>O padrão da conta é Boleto único. Cada grupo abaixo continua editável campo a campo.</p>
      </div>
      <div className="grid gap-4">
        {billing.map((rule) => (
          <Card key={rule.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-pine">{rule.name}</h2>
                <p className="text-sm text-muted">{rule.description}</p>
              </div>
              {rule.name === "Boleto único" ? <Badge>Padrão</Badge> : null}
            </div>
            <dl className="mt-3 grid gap-2 text-sm md:grid-cols-3">
              <div><dt className="text-muted">Tipo</dt><dd>{BILLING_KIND_LABEL[rule.billingKind]}</dd></div>
              <div><dt className="text-muted">Vencimento</dt><dd>{rule.dueDays ?? "vazio"} · {DUE_DATE_LABEL[rule.dueDateType]}</dd></div>
              <div><dt className="text-muted">Tarifa HFP fixa</dt><dd data-testid={`tarifa-${rule.id}`}>{rule.fixedTariffHfp}</dd></div>
              <div><dt className="text-muted">Juros / multa</dt><dd>{rule.interestPct}% · {rule.fineValue}% {rule.fineType}</dd></div>
              <div><dt className="text-muted">GD II / geradora</dt><dd>{rule.gd2Discount ? "ligado" : "desligado"} · {rule.generatorUnitRule ? "ligada" : "desligada"}</dd></div>
              <div><dt className="text-muted">Plataforma</dt><dd>{rule.paymentPlatform}{rule.attachUtilityBill ? " · anexa fatura" : ""}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-muted">{LAW_14300_NOTICE_PLACEHOLDER}</p>
            <div className="mt-3 flex gap-4">
              <Link className="text-sm font-semibold text-leaf" href={`/regras/cobranca/${rule.id}`} data-testid={`edit-rule-${rule.name}`}>Editar campos</Link>
              <form action={duplicateRule}><input type="hidden" name="id" value={rule.id} /><button className="text-sm font-semibold text-leaf" type="submit">Duplicar grupo</button></form>
            </div>
          </Card>
        ))}
      </div>
      <h2 className="mb-3 mt-8 text-xl font-semibold text-pine">Investidor</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {investors.map((rule) => <Card key={rule.id}><h3 className="font-semibold">{rule.name}</h3><p className="text-sm">{rule.type} · {rule.value} · deduz fatura da geradora: {rule.deductGeneratorBill ? "sim" : "não"} · {rule.grouping} · dedução dinâmica {rule.dynamicDeduction}</p><Link className="text-sm font-semibold text-leaf" href={`/regras/investidor/${rule.id}`}>Editar</Link></Card>)}
      </div>
      <h2 className="mb-3 mt-8 text-xl font-semibold text-pine">Comissão</h2>
      {commissions.map((rule) => <Card key={rule.id}><h3 className="font-semibold">{rule.name}</h3><p className="text-sm">Primeira cobrança: {rule.firstType}. Recorrentes: {rule.recurringValue}% ({rule.recurringType}). Sem prazo de duração configurável.</p><Link className="text-sm font-semibold text-leaf" href={`/regras/comissao/${rule.id}`}>Editar</Link></Card>)}
    </div>
  );
}
