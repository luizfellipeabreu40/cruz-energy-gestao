import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { charges, consumerUnits, customers, energyBills, mailboxes } from "@/db/schema";
import { brl, monthBr } from "@/lib/format";

export default async function ClientePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const { aba = "visao" } = await searchParams;
  const [customer] = await db().select().from(customers).where(eq(customers.id, id));
  if (!customer) notFound();
  const ucs = await db().select().from(consumerUnits).where(eq(consumerUnits.customerId, id));
  const bills = await db().select().from(energyBills);
  const ownBills = bills.filter((bill) => ucs.some((uc) => uc.id === bill.consumerUnitId));
  const chargeRows = await db().select().from(charges).where(eq(charges.customerId, id));
  const [mailbox] = await db().select().from(mailboxes).where(eq(mailboxes.customerId, id));
  return (
    <div>
      <PageHeader title={customer.name} description={`${customer.email || "sem e-mail"} · ${customer.phone || "sem telefone"} · ${customer.city || ""}`} />
      <div className="mb-4 flex gap-2 text-sm">
        {["visao", "ucs", "faturas", "cobrancas"].map((tab) => <Link key={tab} className={`rounded-full px-3 py-1 ${aba === tab ? "bg-pine text-white" : "bg-paper"}`} href={`/clientes/${id}?aba=${tab}`}>{tab}</Link>)}
      </div>
      {aba === "visao" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h2 className="font-semibold">Cadastro</h2>
            <p className="mt-2 text-sm">Documento {customer.cpf || customer.cnpj || "—"}</p>
            <p className="text-sm">Profissão {customer.profession || "—"} · estado civil {customer.maritalStatus || "—"}</p>
            <p className="text-sm">Matrícula {customer.matriculaCooperado || "—"} · dia de cobrança {customer.billingDay ?? "—"}</p>
            <p className="text-sm">Boleto separado? {customer.separateBilling ? "Sim" : "Não"}</p>
          </Card>
          <Card>
            <h2 className="font-semibold">Baixa automática de faturas</h2>
            {mailbox ? <p className="mt-2 text-sm">Endereço para cadastrar na Equatorial: <strong>{mailbox.address}</strong></p> : <p className="mt-2 text-sm">Este cliente ainda não tem e-mail dinâmico. A captura automática pode ser ligada em Configurações.</p>}
            <p className="mt-2 text-sm text-muted">Faturas capturadas em out/2026: {ownBills.filter((bill) => String(bill.referenceMonth).startsWith("2026-10")).length}/{ucs.length}</p>
          </Card>
        </div>
      ) : null}
      {aba === "ucs" ? <Card>{ucs.map((uc) => <p key={uc.id}><Link href={`/unidades/${uc.id}`}>{uc.nome}</Link> · {uc.numeroInstalacao}</p>)}</Card> : null}
      {aba === "faturas" ? <Card>{ownBills.map((bill) => <p key={bill.id}><Link href={`/faturas/${bill.id}`}>{monthBr(String(bill.referenceMonth))}</Link> · {brl(bill.accountValue)}</p>)}</Card> : null}
      {aba === "cobrancas" ? <Card>{chargeRows.map((charge) => <p key={charge.id}><Link href={`/cobrancas/${charge.id}`}>#{charge.numberBilling}</Link> · {brl(charge.amount)} · {charge.status}</p>)}</Card> : null}
    </div>
  );
}
