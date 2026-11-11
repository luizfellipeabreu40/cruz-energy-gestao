import { and, eq, isNull } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { PlantForm } from "@/components/plant-form";
import { db } from "@/db";
import { billingRuleGroups, commissionRuleGroups, investorRuleGroups } from "@/db/schema";
import { readSession } from "@/lib/session";
import { savePlant } from "@/server/record";

export default async function NovaUsinaPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const session = await readSession();
  const rules = await db().select().from(billingRuleGroups).where(and(eq(billingRuleGroups.organizationId, session!.organizationId), isNull(billingRuleGroups.deletedAt)));
  const investors = await db().select().from(investorRuleGroups).where(and(eq(investorRuleGroups.organizationId, session!.organizationId), isNull(investorRuleGroups.deletedAt)));
  const commissions = await db().select().from(commissionRuleGroups).where(and(eq(commissionRuleGroups.organizationId, session!.organizationId), isNull(commissionRuleGroups.deletedAt)));
  return (
    <div>
      <PageHeader title="Nova usina" description="Nome, tags, imagem, doze estimativas, potência, capex, preço da energia, moeda e endereço." />
      {erro ? <p className="mb-3 text-sm text-clay">{erro}</p> : null}
      <PlantForm action={savePlant} rules={rules} investors={investors} commissions={commissions} />
    </div>
  );
}
