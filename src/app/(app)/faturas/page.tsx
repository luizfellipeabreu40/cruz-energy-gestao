import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { AlertCircle, CheckCircle2, Clock, FileText, UserRound } from "lucide-react";
import { db } from "@/db";
import { consumerUnits, energyBills, plants } from "@/db/schema";
import { BILL_STATUS } from "@/domain/labels";
import { brl } from "@/lib/format";
import { readSession } from "@/lib/session";
import { uploadBill } from "@/server/actions";
import { bulkBills } from "@/server/record";

const CARDS = [
  { status: 6, label: "Não capturadas", icon: <Clock size={16} />, tone: "text-sky-500" },
  { status: 1, label: "Processado", icon: <CheckCircle2 size={16} />, tone: "text-sky-500" },
  { status: 2, label: "Erro", icon: <AlertCircle size={16} />, tone: "text-red-500" },
  { status: 3, label: "Aguardando Geradora", icon: <Clock size={16} />, tone: "text-sky-500" },
  { status: 4, label: "Aguardando Cliente", icon: <UserRound size={16} />, tone: "text-sky-500" },
];

export default async function FaturasPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const session = await readSession();
  const rows = await db().select().from(energyBills).where(and(eq(energyBills.organizationId, session!.organizationId), isNull(energyBills.deletedAt)));
  const ucs = await db().select().from(consumerUnits).where(eq(consumerUnits.organizationId, session!.organizationId));
  const plantRows = await db().select().from(plants).where(eq(plants.organizationId, session!.organizationId));
  const filtered = status ? rows.filter((bill) => String(bill.status) === status) : rows;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Faturas</h1>
          <p className="text-xs text-muted">Envie suas faturas em PDF ou XML e acompanhe o processamento em tempo real.</p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <Link className="font-bold text-brand" href="/faturas/nova">Inserir dados manualmente</Link>
          <form action={bulkBills}><button name="bulk" value="reprocessar" className="h-8 rounded-md bg-brand px-3 font-bold text-white">Reprocessar faturas</button></form>
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-5">
        {CARDS.map((card) => {
          const count = rows.filter((bill) => bill.status === card.status).length;
          return (
            <Link key={card.status} href={`/faturas?status=${card.status}`} className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-3">
              <span className="flex items-center gap-2 text-xs"><span className={card.tone}>{card.icon}</span>{card.label}</span>
              <span className="text-right text-sm font-bold">{count}<span className="block text-[10px] font-normal text-muted">/ {rows.length}</span></span>
            </Link>
          );
        })}
      </div>
      <form action={uploadBill} className="grid place-items-center rounded-lg border border-dashed border-border bg-card/60 px-6 py-8 text-center text-xs text-muted">
        <FileText className="mb-2 text-slate-400" />
        <p>Arraste aqui a fatura (PDF ou XML)</p>
        <p>ou clique para escolher os arquivos no computador</p>
        <input name="file" type="file" accept=".pdf,.xml,application/pdf,text/xml" className="mt-3 text-xs" />
        <button className="mt-2 font-bold text-brand" type="submit">Importar</button>
      </form>
      <form action={bulkBills} className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
          <div>
            <h2 className="text-sm font-bold">Lista de faturas</h2>
            <p className="text-[11px] text-muted">Gerencie e acompanhe as faturas importadas.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <input placeholder="Pesquisar..." className="h-8 rounded-md border border-border px-2" />
            <select name="plantId" className="h-8 rounded-md border border-border px-2">{plantRows.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}</select>
            <button name="bulk" value="relacionar" className="h-8 rounded-md border border-border px-2">Relacionar à usina</button>
            <button name="bulk" value="excluir" className="h-8 rounded-md border border-border px-2">Excluir</button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th></th><th>Rua e Número</th><th>Mês Referência</th><th>Instalação</th><th>Economia (R$)</th><th>Unidade Geradora</th><th>Valor conta (R$)</th><th>Status</th><th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((bill) => {
                const uc = ucs.find((item) => item.id === bill.consumerUnitId);
                return (
                  <tr key={bill.id}>
                    <td><input type="checkbox" name="id" value={bill.id} /></td>
                    <td className="max-w-[220px] truncate">{uc?.street || "—"}</td>
                    <td><Link className="font-bold" href={`/faturas/${bill.id}`}>{String(bill.referenceMonth).slice(0, 7)}</Link></td>
                    <td>{bill.installationNumber}</td>
                    <td>{brl(bill.savings)}</td>
                    <td><span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${bill.generatorUnit ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-500"}`}>{bill.generatorUnit ? "sim" : "não"}</span></td>
                    <td className="font-bold text-amber-700">{brl(bill.accountValue)}</td>
                    <td title={BILL_STATUS[bill.status]}>{bill.status === 1 ? <CheckCircle2 className="text-emerald-500" size={16} /> : bill.status === 2 ? <AlertCircle className="text-red-500" size={16} /> : <Clock className="text-sky-500" size={16} />}</td>
                    <td><Link className="text-xs font-bold text-brand" href={`/faturas/${bill.id}/editar`}>...</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </form>
    </div>
  );
}
