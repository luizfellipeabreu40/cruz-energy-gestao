import { Field, Input, Select } from "@/components/ui";
import { MONTH_LABELS } from "@/domain/forms";
import type { plants } from "@/db/schema";

type Plant = typeof plants.$inferSelect;

export function PlantForm({
  action,
  plant,
  rules,
  investors,
  commissions,
}: {
  action: (formData: FormData) => Promise<void>;
  plant?: Plant | null;
  rules: { id: string; name: string }[];
  investors: { id: string; name: string }[];
  commissions: { id: string; name: string }[];
}) {
  const estimates = plant?.monthlyEstimate ?? [];
  return (
    <form action={action} data-testid="plant-form" className="grid gap-4 rounded-3xl border border-line bg-paper p-5 md:grid-cols-2">
      {plant ? <input type="hidden" name="id" value={plant.id} /> : null}
      <Field label="Nome"><Input data-testid="plant-name" name="name" required defaultValue={plant?.name} /></Field>
      <Field label="Tags (separadas por vírgula)"><Input name="tags" defaultValue={(plant?.tags ?? []).join(", ")} /></Field>
      <Field label="Imagem"><Input name="image" type="file" accept="image/*" /></Field>
      <Field label="Potência (kWp)"><Input data-testid="plant-kwp" name="powerKwp" type="number" step="0.001" defaultValue={plant?.powerKwp ?? ""} /></Field>
      <Field label="Capex (R$)"><Input name="capex" type="number" step="0.01" defaultValue={plant?.capex ?? ""} /></Field>
      <Field label="Preço da energia"><Input name="energyPrice" type="number" step="0.000001" defaultValue={plant?.energyPrice ?? ""} /></Field>
      <Field label="Moeda"><Select name="currency" defaultValue={plant?.currency ?? "BRL"}><option value="BRL">BRL</option></Select></Field>
      <Field label="Plano"><Select name="plan" defaultValue={plant?.plan ?? "spe"}><option value="spe">SPE</option><option value="pro">Pro</option><option value="free">Free</option></Select></Field>
      <Field label="Rua"><Input name="street" defaultValue={plant?.street ?? ""} /></Field>
      <Field label="Cidade"><Input name="city" defaultValue={plant?.city ?? ""} /></Field>
      <Field label="Estado"><Input name="state" defaultValue={plant?.state ?? "GO"} /></Field>
      <Field label="CEP"><Input name="zip" defaultValue={plant?.zip ?? ""} /></Field>
      <Field label="Latitude"><Input name="latitude" defaultValue={plant?.latitude ?? ""} /></Field>
      <Field label="Longitude"><Input name="longitude" defaultValue={plant?.longitude ?? ""} /></Field>
      <Field label="Regra de cobrança"><Select name="billingRuleGroupId" defaultValue={plant?.billingRuleGroupId ?? ""}><option value="">Padrão da conta</option>{rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.name}</option>)}</Select></Field>
      <Field label="Regra do investidor"><Select name="investorRuleGroupId" defaultValue={plant?.investorRuleGroupId ?? ""}><option value="">Padrão da conta</option>{investors.map((rule) => <option key={rule.id} value={rule.id}>{rule.name}</option>)}</Select></Field>
      <Field label="Regra de comissão"><Select name="commissionRuleGroupId" defaultValue={plant?.commissionRuleGroupId ?? ""}><option value="">Padrão da conta</option>{commissions.map((rule) => <option key={rule.id} value={rule.id}>{rule.name}</option>)}</Select></Field>
      <div className="md:col-span-2">
        <p className="mb-2 text-sm font-medium text-pine">Estimativa mensal (kWh)</p>
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {MONTH_LABELS.map((label, index) => (
            <label key={label} className="text-xs text-muted">{label}
              <input name={`estimate_${index}`} defaultValue={estimates[index] ?? ""} className="mt-1 w-full rounded-xl border border-line px-2 py-2 text-sm text-ink" />
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input name="priority" type="checkbox" defaultChecked={plant?.surplusPriorityEnabled} /> Injeção por prioridade</label>
      <label className="flex items-center gap-2 text-sm"><input name="public" type="checkbox" defaultChecked={plant?.publicAccessEnabled} /> Acesso público</label>
      {plant?.photoUrl ? <p className="text-sm md:col-span-2">Imagem atual: <a className="text-leaf" href={plant.photoUrl}>{plant.photoUrl}</a></p> : null}
      <div className="md:col-span-2"><button data-testid="plant-save" className="rounded-full bg-leaf px-5 py-2 font-semibold text-white" type="submit">{plant ? "Salvar usina" : "Criar usina"}</button></div>
    </form>
  );
}
