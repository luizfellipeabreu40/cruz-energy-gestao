import { PageHeader } from "@/components/ui";
import { brl } from "@/lib/format";
import { readSession } from "@/lib/session";
import { generateChargesAction } from "@/server/actions";
import { previewCharges } from "@/server/ops";

export default async function GerarPage({ searchParams }: { searchParams: Promise<{ aviso?: string; month?: string }> }) {
  const params = await searchParams;
  const month = params.month || "2026-10";
  const session = await readSession();
  const groups = await previewCharges(session!.organizationId, month);
  return (
    <div>
      <PageHeader title="Gerar cobranças" description="A lista mostra Apto, Não apto ou Já cobrado. A regra do segmento vence a da usina." />
      {params.aviso ? <p className="mb-4 rounded-xl bg-[#f8ead0] px-3 py-2 text-sm">{params.aviso}</p> : null}
      <form className="mb-4" action="/cobrancas/gerar"><input name="month" defaultValue={month} className="rounded-xl border border-line px-3 py-2" /><button className="ml-2 text-sm font-semibold text-leaf">Ver mês</button></form>
      <form action={generateChargesAction}>
        <input type="hidden" name="month" value={month} />
        <div className="mb-3 flex gap-2">
          <button name="kind" value="demonstrativo" className="rounded-full border border-line bg-paper px-4 py-2 text-sm font-semibold">Gerar demonstrativo(s)</button>
          <button name="kind" value="cobranca" className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Gerar cobranças</button>
        </div>
        <div className="overflow-hidden rounded-3xl border border-line bg-paper">
          <table className="data">
            <thead><tr><th></th><th>Cliente</th><th>UCs</th><th>Regra</th><th>Origem</th><th>Total</th><th>Demonstrativo</th><th>Cobrança</th></tr></thead>
            <tbody>
              {groups.map((group) => {
                const cobrancaBlocked = group.cobranca.status !== "apto";
                return (
                  <tr key={group.ucIds.join("-")}>
                    <td>{cobrancaBlocked && group.demonstrativo.status !== "apto" ? null : <input name="ucId" type="checkbox" value={group.ucIds.join(",")} defaultChecked={group.cobranca.status === "apto"} />}</td>
                    <td>{group.customer?.name || "Sem cliente"}</td>
                    <td>{group.units.map((uc) => uc.nome).join(", ")}</td>
                    <td>{group.rule?.name || "—"}</td>
                    <td>{group.source}{group.segmentName ? ` · ${group.segmentName}` : ""}</td>
                    <td>{group.draft ? brl(group.draft.total) : "—"}</td>
                    <td>{group.demonstrativo.status === "ja_cobrado" ? "Já cobrado" : group.demonstrativo.status === "apto" ? "Apto" : "Não apto"} {group.demonstrativo.reasons.map((reason) => reason.label).join("; ")}</td>
                    <td>{group.cobranca.status === "ja_cobrado" ? "Já cobrado" : group.cobranca.status === "apto" ? "Apto" : "Não apto"} {group.cobranca.reasons.map((reason) => reason.label).join("; ")}</td>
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
