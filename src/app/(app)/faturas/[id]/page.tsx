import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { energyBills } from "@/db/schema";
import { BILL_STATUS } from "@/domain/labels";
import { brl, dateBr, monthBr } from "@/lib/format";
import { reprocessBill } from "@/server/ops";
import { readSession } from "@/lib/session";
import { redirect } from "next/navigation";

async function reprocess(formData: FormData) {
  "use server";
  const session = await readSession();
  if (!session) redirect("/login");
  await reprocessBill(session.organizationId, String(formData.get("id")));
  redirect("/faturas");
}

export default async function FaturaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [bill] = await db().select().from(energyBills).where(eq(energyBills.id, id));
  if (!bill) notFound();
  const posts = ["hfp", "hp", "hr", "hi"] as const;
  return (
    <div>
      <PageHeader title={`Fatura ${monthBr(String(bill.referenceMonth))}`} description={`UC ${bill.installationNumber} · ${bill.utilityCompany} · origem ${bill.source}`} actions={<Badge tone={bill.status === 2 ? "clay" : "mist"}>{BILL_STATUS[bill.status]}</Badge>} />
      {bill.errorMessage ? <p className="mb-4 rounded-2xl bg-[#f8e4e1] px-4 py-3 text-sm text-clay">{bill.errorMessage}</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Valores</h2>
          <p>Conta {brl(bill.accountValue)}</p>
          <p>Iluminação pública {brl(bill.publicLighting)}</p>
          <p>Outros {brl(bill.otherValues)} · SPE {brl(bill.otherValuesSpe)} · multas {brl(bill.fines)}</p>
          <p>Desconto GD {brl(bill.gdDiscountValue)}</p>
          <p className="text-sm text-muted">PIS {bill.taxes?.pis ?? "—"} · COFINS {bill.taxes?.cofins ?? "—"} · ICMS {bill.taxes?.icms ?? "—"} · ICMS liminar {bill.taxes?.icmsLiminar ?? "—"}</p>
          <p className="text-sm text-muted">Leitura anterior {dateBr(bill.previousReadingDate)} · atual {dateBr(bill.currentReadingDate)} · vencimento {dateBr(bill.dueDate)} · importação {dateBr(bill.importedAt)}</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Postos tarifários</h2>
          {posts.map((post) => {
            const block = bill.tariffBlocks?.[post];
            if (!block) return <p key={post} className="text-sm text-muted">{post.toUpperCase()}: sem dados {post === "hi" ? "(significado de HI a confirmar, Q-13)" : ""}</p>;
            return <p key={post} className="text-sm">{post.toUpperCase()} · tarifa {block.fullTariff} · compensação {block.compensationTariff ?? "—"} · consumo {block.consumptionKwh} · compensado {block.compensatedKwh} · não compensado {block.uncompensatedKwh} · injeção {block.injectionKwh} · saldo {block.creditBalanceKwh}</p>;
          })}
          {(bill.fineItems ?? []).map((fine, index) => <p key={index} className="text-sm">Multa: {String((fine as { description?: string }).description || "item")}</p>)}
        </Card>
      </div>
      <form action={reprocess} className="mt-4"><input type="hidden" name="id" value={bill.id} /><button className="rounded-full border border-line px-4 py-2 text-sm" type="submit">Reprocessar</button></form>
    </div>
  );
}
