import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { companies, dealProducts, deals, people, products } from "@/db/schema";
import { brl } from "@/lib/format";

export default async function NegocioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [deal] = await db().select().from(deals).where(eq(deals.id, id));
  if (!deal) notFound();
  const links = await db().select().from(dealProducts).where(eq(dealProducts.dealId, id));
  const productRows = await db().select().from(products);
  const [company] = deal.companyId ? await db().select().from(companies).where(eq(companies.id, deal.companyId)) : [];
  const [person] = deal.personId ? await db().select().from(people).where(eq(people.id, deal.personId)) : [];
  return (
    <Card>
      <PageHeader title={deal.name} description={`${deal.status} · ${brl(deal.amount)}`} />
      <p className="text-sm">Empresa do CRM: {company?.name || "cadastro separado do cliente solar"} · pessoa {person ? `${person.firstName} ${person.lastName || ""}` : "—"}</p>
      <h2 className="mt-4 font-semibold">Produtos</h2>
      {links.map((link) => <p key={link.productId}>{productRows.find((product) => product.id === link.productId)?.name} × {link.quantity}</p>)}
      {!links.length ? <p className="text-sm text-muted">Sem produtos.</p> : null}
    </Card>
  );
}
