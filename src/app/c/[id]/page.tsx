import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { charges, organizations } from "@/db/schema";
import { brl, dateBr } from "@/lib/format";

export default async function PublicChargePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [charge] = await db().select().from(charges).where(eq(charges.id, id));
  if (!charge || charge.deletedAt) notFound();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, charge.organizationId));
  const qr = charge.pixCopyPaste ? await QRCode.toDataURL(charge.pixCopyPaste) : null;
  const snapshot = charge.customerSnapshot as { name?: string };
  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <p className="text-sm uppercase tracking-[0.16em] text-leaf">{org?.name}</p>
      <h1 className="mt-2 text-3xl font-semibold text-pine">{charge.kind === "demonstrativo" ? "Demonstrativo" : "Cobrança"} de {snapshot.name}</h1>
      <p className="mt-2 text-muted">Vencimento {dateBr(charge.dueDate)}</p>
      <p className="mt-6 text-4xl font-semibold">{brl(charge.amount)}</p>
      {charge.barCode ? <p className="mt-4 break-all text-sm">{charge.barCode}</p> : <p className="mt-4 text-sm">Sem boleto — este documento é só o extrato.</p>}
      {qr ? <img alt="PIX" src={qr} className="mt-4 h-48 w-48" /> : null}
    </main>
  );
}
