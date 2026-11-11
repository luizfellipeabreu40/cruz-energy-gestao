import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Field, Input, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { energyBills } from "@/db/schema";
import { saveBillEdits } from "@/server/record";

export default async function EditarFaturaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [bill] = await db().select().from(energyBills).where(eq(energyBills.id, id));
  if (!bill) notFound();
  const hfp = bill.tariffBlocks?.hfp ?? {};
  return (
    <div>
      <PageHeader title="Editar fatura" description="Inclusive Outros Valores SPE, que entram na cobrança seguinte." />
      <form action={saveBillEdits} className="grid max-w-xl gap-3 rounded-3xl border border-line bg-paper p-5">
        <input type="hidden" name="id" value={bill.id} />
        <Field label="Vencimento"><Input name="dueDate" type="date" defaultValue={bill.dueDate ?? ""} /></Field>
        <Field label="Valor da conta"><Input name="account" defaultValue={bill.accountValue} /></Field>
        <Field label="Iluminação pública"><Input name="lighting" defaultValue={bill.publicLighting} /></Field>
        <Field label="Outros valores"><Input name="other" defaultValue={bill.otherValues} /></Field>
        <Field label="Outros valores SPE"><Input name="spe" defaultValue={bill.otherValuesSpe} /></Field>
        <Field label="Multas"><Input name="fines" defaultValue={bill.fines} /></Field>
        <Field label="Desconto GD II"><Input name="gd2" defaultValue={bill.gdDiscountValue} /></Field>
        <Field label="Consumo HFP"><Input name="consumption" defaultValue={hfp.consumptionKwh ?? ""} /></Field>
        <Field label="Compensado HFP"><Input name="compensated" defaultValue={hfp.compensatedKwh ?? ""} /></Field>
        <Field label="Injeção HFP"><Input name="injection" defaultValue={hfp.injectionKwh ?? ""} /></Field>
        <Field label="Saldo de crédito"><Input name="balance" defaultValue={hfp.creditBalanceKwh ?? ""} /></Field>
        <Field label="Tarifa HFP"><Input name="tariff" defaultValue={hfp.fullTariff ?? ""} /></Field>
        <button className="rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Salvar fatura</button>
      </form>
    </div>
  );
}
