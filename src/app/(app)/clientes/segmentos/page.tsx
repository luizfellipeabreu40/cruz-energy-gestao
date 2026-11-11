import { eq } from "drizzle-orm";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { billingRuleGroups, segments } from "@/db/schema";
import { readSession } from "@/lib/session";

export default async function SegmentosPage() {
  const session = await readSession();
  const rows = await db().select().from(segments).where(eq(segments.organizationId, session!.organizationId));
  const rules = await db().select().from(billingRuleGroups).where(eq(billingRuleGroups.organizationId, session!.organizationId));
  return (
    <div>
      <PageHeader title="Segmentos" description="Um segmento dinâmico aplica um grupo de regras antes da regra da usina." />
      {rows.map((segment) => (
        <Card key={segment.id} className="mb-3">
          <h2 className="font-semibold">{segment.name}</h2>
          <p className="text-sm text-muted">Filtro {JSON.stringify(segment.filters)} → {rules.find((rule) => rule.id === segment.billingRuleGroupId)?.name}</p>
        </Card>
      ))}
    </div>
  );
}
