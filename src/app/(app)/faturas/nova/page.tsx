import { Field, Input, PageHeader } from "@/components/ui";
import { saveManualBill, uploadBill } from "@/server/actions";

export default async function NovaFaturaPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <PageHeader title="Enviar PDF ou XML" description="O extrator lê o texto. Sem um PDF real da Equatorial (Q-15), o que não bater no modelo fica em Erro para completar à mão." />
        {erro ? <p className="mb-3 text-sm text-clay">{erro}</p> : null}
        <form action={uploadBill} className="rounded-3xl border border-line bg-paper p-5">
          <input name="file" type="file" accept=".pdf,.xml,application/pdf,text/xml" required />
          <button className="mt-4 rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Importar</button>
        </form>
      </div>
      <div>
        <PageHeader title="Lançamento manual" description="Campos da fatura por posto, tributos e datas. Grupo B preenche só HFP." />
        <form action={saveManualBill} className="grid gap-3 rounded-3xl border border-line bg-paper p-5">
          <Field label="Número da UC"><Input name="installation" required /></Field>
          <Field label="Mês (AAAA-MM)"><Input name="month" defaultValue="2026-10" /></Field>
          <Field label="Vencimento"><Input name="dueDate" type="date" /></Field>
          <Field label="Total da conta"><Input name="account" type="number" step="0.01" /></Field>
          <Field label="Iluminação pública"><Input name="lighting" type="number" step="0.01" /></Field>
          <Field label="Consumo HFP kWh"><Input name="consumption" type="number" step="0.01" /></Field>
          <Field label="Compensado HFP kWh"><Input name="compensated" type="number" step="0.01" /></Field>
          <Field label="Não compensado kWh"><Input name="uncompensated" type="number" step="0.01" /></Field>
          <Field label="Injeção kWh"><Input name="injection" type="number" step="0.01" /></Field>
          <Field label="Tarifa"><Input name="tariff" type="number" step="0.000001" /></Field>
          <Field label="Saldo de crédito kWh"><Input name="balance" type="number" step="0.01" /></Field>
          <Field label="Desconto GD II (R$)"><Input name="gd2" type="number" step="0.01" /></Field>
          <Field label="Outros valores SPE"><Input name="spe" type="number" step="0.01" /></Field>
          <Field label="Multas"><Input name="fines" type="number" step="0.01" /></Field>
          <Field label="Descrição da multa"><Input name="fineDetail" /></Field>
          <label className="text-sm"><input name="flag" type="checkbox" /> Fatura tem itens de bandeira</label>
          <button className="rounded-full bg-pine px-4 py-2 font-semibold text-white" type="submit">Lançar e auditar</button>
        </form>
      </div>
    </div>
  );
}
