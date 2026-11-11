import { Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { AUTOMATION_ACTIONS, AUTOMATION_ENTITIES, AUTOMATION_EVENTS } from "@/domain/automation";
import { saveAutomation } from "@/server/actions";

export default function NovaAutomacaoPage() {
  const sample = JSON.stringify([{ kind: "atraso", days: 1 }, { kind: "condicao", field: "cobranca.status", op: "eq", value: "pending" }, { kind: "acao", action: "enviar_email", config: { templateKey: "cobranca-vencida" } }], null, 2);
  return (
    <div>
      <PageHeader title="Nova automação" description="O catálogo de condições é o conjunto confirmado mais os campos úteis. A lista original completa não foi capturada (Q-61)." />
      <form action={saveAutomation} className="grid max-w-2xl gap-3">
        <Field label="Nome"><Input name="name" required /></Field>
        <Field label="Entidade"><Select name="entity">{AUTOMATION_ENTITIES.map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field label="Evento"><Select name="event">{AUTOMATION_EVENTS.map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field label="Passos (JSON)"><Textarea name="steps" rows={8} defaultValue={sample} /></Field>
        <p className="text-xs text-muted">Ações: {AUTOMATION_ACTIONS.join(", ")}</p>
        <label className="text-sm"><input name="enabled" type="checkbox" defaultChecked /> Ativa</label>
        <label className="text-sm"><input name="bulk" type="checkbox" /> Executar também em ações em massa</label>
        <button className="rounded-full bg-leaf px-4 py-2 font-semibold text-white" type="submit">Salvar</button>
      </form>
    </div>
  );
}
