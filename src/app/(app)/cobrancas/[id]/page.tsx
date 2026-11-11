import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { chargeCommissions, charges, organizations } from "@/db/schema";
import { chargeDisplayStatus } from "@/domain/uc-status";
import { brl, dateBr, monthBr } from "@/lib/format";
import { changeDueDate, deleteCharge, emailCharge, markPaid, markPending } from "@/server/actions";
import { deferredIntegrations } from "@/integrations/mail";

type Line = { code: string; label: string; block: string; amount: string; informational?: boolean; quantity?: string; rate?: string };

export default async function CobrancaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const [charge] = await db().select().from(charges).where(eq(charges.id, id));
  if (!charge) notFound();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, charge.organizationId));
  const commissions = await db().select().from(chargeCommissions).where(eq(chargeCommissions.chargeId, id));
  const breakdown = (charge.breakdown || {}) as { lines?: Line[]; banner?: string | null; total?: string; ruleName?: string };
  const lines = breakdown.lines ?? [];
  const utility = lines.filter((line) => line.block === "concessionaria");
  const generator = lines.filter((line) => line.block === "geradora" && line.code !== "total");
  const qr = charge.pixCopyPaste ? await QRCode.toDataURL(charge.pixCopyPaste) : null;
  const snapshot = charge.customerSnapshot as { name?: string; document?: string };
  return (
    <div>
      <PageHeader eyebrow={charge.kind === "demonstrativo" ? "Demonstrativo" : "Cobrança"} title={`${snapshot.name || "Cliente"} · ${monthBr(String(charge.monthReference))}`} description={`${charge.appliedRuleName || "Sem regra"} · vencimento ${dateBr(charge.dueDate)}`} actions={<Badge>{chargeDisplayStatus(charge.status)}</Badge>} />
      {erro ? <p className="mb-4 rounded-xl bg-[#f8e4e1] px-3 py-2 text-sm text-clay">{erro}</p> : null}
      <div className="mb-4 flex flex-wrap gap-2">
        <form action={markPaid}><input type="hidden" name="id" value={id} /><button data-testid="mark-paid" className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Marcar como pago</button></form>
        <form action={markPending}><input type="hidden" name="id" value={id} /><button className="rounded-full border border-line bg-paper px-4 py-2 text-sm" type="submit">Marcar como pendente</button></form>
        <form action={emailCharge}><input type="hidden" name="id" value={id} /><button className="rounded-full border border-line bg-paper px-4 py-2 text-sm" type="submit">Enviar por e-mail</button></form>
        <form action={deleteCharge}><input type="hidden" name="id" value={id} /><button className="rounded-full bg-clay px-4 py-2 text-sm text-white" type="submit">Excluir e permitir regerar</button></form>
      </div>
      <p className="mb-4 text-sm text-muted">{deferredIntegrations.nfse.message}</p>
      <form action={changeDueDate} className="mb-4 flex gap-2">
        <input type="hidden" name="id" value={id} />
        <input name="dueDate" type="date" className="rounded-xl border border-line px-3 py-2" />
        <button className="rounded-full border border-line px-4 py-2 text-sm" type="submit">Alterar vencimento</button>
      </form>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Card>
          <p className="text-xs uppercase tracking-wide text-muted">{org?.name}</p>
          <h2 className="mt-4 font-semibold text-pine">Concessionária</h2>
          {utility.map((line) => <div key={line.code + line.label} className="flex justify-between border-b border-line py-2 text-sm"><span>{line.label}{line.quantity ? ` · ${line.quantity}` : ""}</span><span>{line.informational && line.code === "utility_credit_balance" ? `${line.quantity} kWh` : brl(line.amount)}</span></div>)}
          <h2 className="mt-6 font-semibold text-pine">Geradora</h2>
          {generator.map((line) => <div key={line.code + (line.quantity || "")} className="flex justify-between border-b border-line py-2 text-sm"><span>{line.label}</span><span>{brl(line.amount)}</span></div>)}
          {breakdown.banner ? <p className="mt-4 rounded-xl bg-[#f8ead0] px-3 py-2 text-sm font-semibold text-amber">{breakdown.banner}</p> : null}
          <div className="mt-4 flex items-end justify-between">
            <span className="text-lg font-semibold">Total a pagar</span>
            <span data-testid="total-a-pagar" className="text-3xl font-semibold text-pine">{brl(charge.amount)}</span>
          </div>
          {charge.kind === "demonstrativo" ? <p className="mt-3 text-sm text-muted">Demonstrativo: nenhum boleto nem PIX foi emitido.</p> : null}
        </Card>
        <Card>
          <h2 className="font-semibold">Pagamento</h2>
          {charge.barCode ? <p className="mt-3 break-all text-sm">{charge.barCode}</p> : <p className="mt-3 text-sm text-muted">Sem linha digitável.</p>}
          {qr ? <img alt="QR Code PIX" src={qr} className="mt-4 h-48 w-48" /> : null}
          {charge.pixCopyPaste ? <p className="mt-2 break-all text-xs text-muted">{charge.pixCopyPaste}</p> : null}
          <p className="mt-4 text-sm">Comissão {brl(charge.commissionAmount)} · {charge.commissionStatus || "—"}</p>
          {commissions.map((item) => <p key={item.id} className="text-sm text-muted">Lançamento {brl(item.amount)} · {item.status}</p>)}
          <p className="mt-4 text-xs text-muted">Envio: {charge.sentStatus}. Gateway: {String((charge.providerData as { mode?: string })?.mode || "—")}</p>
        </Card>
      </div>
    </div>
  );
}
