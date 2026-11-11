import { PageHeader } from "@/components/ui";
import { importDeals } from "@/server/record";

export default async function ImportarNegociosPage({ searchParams }: { searchParams: Promise<{ criados?: string; rejeitados?: string; erro?: string }> }) {
  const params = await searchParams;
  return (
    <div>
      <PageHeader title="Importar negócios" description="Colunas: Nome e Valor. Linha sem nome é rejeitada." />
      {params.criados ? <p className="mb-3 text-sm">Criados: {params.criados}. Rejeitados: {params.rejeitados || "nenhum"}.</p> : null}
      {params.erro ? <p className="mb-3 text-sm text-clay">{params.erro}</p> : null}
      <form action={importDeals} className="rounded-3xl border border-line bg-paper p-5">
        <input name="file" type="file" accept=".xlsx" required />
        <button className="mt-3 rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Importar</button>
      </form>
    </div>
  );
}
