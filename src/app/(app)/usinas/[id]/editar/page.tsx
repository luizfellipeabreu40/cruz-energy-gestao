import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { PlantForm } from "@/components/plant-form";
import { db } from "@/db";
import { billingRuleGroups, commissionRuleGroups, investorRuleGroups, plants } from "@/db/schema";
import { readSession } from "@/lib/session";
import { savePlant } from "@/server/record";

export default async function EditarUsinaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await readSession();
  const [plant] = await db().select().from(plants).where(eq(plants.id, id));
  if (!plant) notFound();
  const rules = await db().select().from(billingRuleGroups).where(and(eq(billingRuleGroups.organizationId, session!.organizationId), isNull(billingRuleGroups.deletedAt)));
  const investors = await db().select().from(investorRuleGroups).where(and(eq(investorRuleGroups.organizationId, session!.organizationId), isNull(investorRuleGroups.deletedAt)));
  const commissions = await db().select().from(commissionRuleGroups).where(and(eq(commissionRuleGroups.organizationId, session!.organizationId), isNull(commissionRuleGroups.deletedAt)));
  return (
    <div>
      <PageHeader title={`Editar ${plant.name}`} description="Os doze meses, o endereço e as regras da usina ficam neste formulário." />
      <PlantForm action={savePlant} plant={plant} rules={rules} investors={investors} commissions={commissions} />
    </div>
  );
}
