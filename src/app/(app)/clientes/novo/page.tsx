import { Field, Input, PageHeader, Select } from "@/components/ui";
import { createCustomer } from "@/server/actions";

export default function NovoClientePage() {
  return (
    <div>
      <PageHeader title="Novo cliente" description="Pessoa física ou jurídica. O card de baixa automática aparece no detalhe." />
      <form action={createCustomer} className="grid max-w-2xl gap-4 rounded-3xl border border-line bg-paper p-5">
        <Field label="Nome"><Input name="name" required /></Field>
        <Field label="Tipo"><Select name="personType"><option value="pf">Pessoa física</option><option value="pj">Pessoa jurídica</option></Select></Field>
        <Field label="CPF"><Input name="cpf" /></Field>
        <Field label="CNPJ"><Input name="cnpj" /></Field>
        <Field label="E-mail"><Input name="email" type="email" required /></Field>
        <Field label="Telefone"><Input name="phone" required /></Field>
        <Field label="Cidade"><Input name="city" defaultValue="Goiânia" /></Field>
        <label className="flex items-center gap-2 text-sm"><input name="separateBilling" type="checkbox" /> Boleto separado?</label>
        <button className="rounded-full bg-leaf px-5 py-2 font-semibold text-white" type="submit">Cadastrar</button>
      </form>
    </div>
  );
}
