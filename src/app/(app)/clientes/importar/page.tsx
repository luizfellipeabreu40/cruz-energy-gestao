import { PageHeader } from "@/components/ui";
import { importCustomers } from "@/server/actions";

export default async function ImportarPage({ searchParams }: { searchParams: Promise<{ criados?: string; rejeitados?: string; erro?: string }> }) {
  const params = await searchParams;
  return (
    <div>
      <PageHeader title="Importar clientes e UCs" description="Planilha .xlsx com colunas: Nome, E-mail, Telefone, Documento, Número UC, Nome UC, Desconto, Rateio. Linha sem número de UC é rejeitada; as outras entram." />
      {params.erro ? <p className="mb-3 text-sm text-clay">{params.erro}</p> : null}
      {params.criados ? <p className="mb-3 text-sm">Criados: {params.criados}. Rejeitados: {params.rejeitados || "nenhum"}.</p> : null}
      <form action={importCustomers} className="rounded-3xl border border-line bg-paper p-5">
        <input name="file" type="file" accept=".xlsx" required />
        <button className="mt-4 rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Importar</button>
      </form>
      <p className="mt-4 text-sm"><a className="font-semibold text-leaf" href="/api/export?entity=clientes">Baixar clientes.xlsx</a> · <a className="font-semibold text-leaf" href="/api/export?entity=ucs">UCs</a> · <a className="font-semibold text-leaf" href="/api/export?entity=faturas">Faturas</a> · <a className="font-semibold text-leaf" href="/api/export?entity=cobrancas">Cobranças</a> · <a className="font-semibold text-leaf" href="/api/export?entity=usinas">Usinas</a></p>
    </div>
  );
}