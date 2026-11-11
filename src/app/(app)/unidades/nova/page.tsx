import { eq, isNull, and } from "drizzle-orm";
import { Field, Input, PageHeader, Select } from "@/components/ui";
import { db } from "@/db";
import { consumerUnits, customers, plants } from "@/db/schema";
import { CONNECTION_TYPES, TARIFF_MODALITIES } from "@/domain/labels";
import { UTILITY_PROVIDERS } from "@/domain/providers";
import { readSession } from "@/lib/session";
import { createConsumerUnit } from "@/server/actions";

export default async function NovaUcPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const session = await readSession();
  const people = await db().select().from(customers).where(and(eq(customers.organizationId, session!.organizationId), isNull(customers.deletedAt)));
  const plantRows = await db().select().from(plants).where(eq(plants.organizationId, session!.organizationId));
  const generators = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session!.organizationId), eq(consumerUnits.unidadeGeradora, true)));
  return (
    <div>
      <PageHeader title="Nova unidade consumidora" description="Se só o novo número ANEEL for informado, ele também vira o número da UC." />
      {erro ? <p className="mb-4 rounded-xl bg-[#f8e4e1] px-3 py-2 text-sm text-clay">{erro}</p> : null}
      <form action={createConsumerUnit} className="grid gap-4 rounded-3xl border border-line bg-paper p-5 md:grid-cols-2">
        <Field label="Cliente"><Select name="customerId">{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</Select></Field>
        <Field label="Usina"><Select name="plantId"><option value="">Sem usina</option>{plantRows.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}</Select></Field>
        <Field label="Número da UC"><Input name="numero" /></Field>
        <Field label="Novo número (ANEEL RN 1.095/2024)"><Input name="novoNumero" /></Field>
        <Field label="Nome"><Input name="nome" required /></Field>
        <Field label="Titular"><Input name="holder" /></Field>
        <Field label="CPF/CNPJ"><Input name="document" /></Field>
        <Field label="Cidade"><Input name="city" defaultValue="Goiânia" /></Field>
        <Field label="Concessionária"><Select name="provider">{UTILITY_PROVIDERS.map((item) => <option key={item.slug} value={item.slug}>{item.label}</option>)}</Select></Field>
        <Field label="Conexão"><Select name="connectionType">{CONNECTION_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</Select></Field>
        <Field label="Modalidade"><Select name="modalidade" defaultValue="8">{TARIFF_MODALITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</Select></Field>
        <Field label="Desconto (%)"><Input name="discount" type="number" step="0.01" defaultValue="15" /></Field>
        <Field label="Compensação (%)"><Input name="compensation" type="number" step="0.01" /></Field>
        <Field label="Carência (meses)"><Input name="graceMonths" type="number" defaultValue="0" /></Field>
        <Field label="Desconto na carência (%)"><Input name="graceDiscount" type="number" step="0.01" /></Field>
        <Field label="Início do contrato"><Input name="contractStart" type="date" /></Field>
        <Field label="Fim do contrato"><Input name="contractEnd" type="date" /></Field>
        <Field label="Média de consumo"><Input name="avg" type="number" /></Field>
        <Field label="Fonte de crédito"><Select name="generatorId"><option value="">Nenhuma</option>{generators.map((uc) => <option key={uc.id} value={uc.id}>{uc.nome}</option>)}</Select></Field>
        <Field label="% de rateio da fonte"><Input name="rateio" type="number" step="0.01" /></Field>
        <Field label="% recomendado da fonte"><Input name="recommended" type="number" step="0.01" /></Field>
        <Field label="Prioridade"><Input name="priority" type="number" /></Field>
        <label className="flex items-center gap-2 text-sm"><input name="geradora" type="checkbox" /> Contém geração própria</label>
        <div className="md:col-span-2"><button className="rounded-full bg-leaf px-5 py-2 font-semibold text-white" type="submit">Salvar UC</button></div>
      </form>
      <p className="mt-3 text-sm text-muted">As fórmulas Economia prevista 12m e % recomendado ficam vazias até serem configuradas (Q-10). O catálogo tem {UTILITY_PROVIDERS.length} concessionárias; a tela original mostrava cerca de 139.</p>
    </div>
  );
}
