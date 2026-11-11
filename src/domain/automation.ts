export type AutomationAction =
  | { type: "criar_tarefa"; config: Record<string, unknown> }
  | { type: "enviar_email"; config: Record<string, unknown> }
  | { type: "enviar_whatsapp"; config: Record<string, unknown> }
  | { type: "editar_campo"; config: Record<string, unknown> }
  | { type: "criar_documento"; config: Record<string, unknown> }
  | { type: "criar_cliente"; config: Record<string, unknown> }
  | { type: "criar_cobranca"; config: Record<string, unknown> };

export type AutomationStep =
  | { kind: "acao"; action: AutomationAction["type"]; config?: Record<string, unknown> }
  | { kind: "condicao"; field: string; op: "eq" | "neq" | "in" | "gt" | "lt"; value: string }
  | { kind: "atraso"; days?: number; hours?: number };

export type AutomationRunPlan =
  | { status: "done"; actions: AutomationAction[] }
  | { status: "waiting"; days: number; hours: number; resumeStep: number; actions: AutomationAction[] }
  | { status: "skipped"; reason: string; actions: AutomationAction[] };

function matches(step: Extract<AutomationStep, { kind: "condicao" }>, ctx: Record<string, string>): boolean {
  const current = String(ctx[step.field] ?? "");
  if (step.op === "eq") return current === step.value;
  if (step.op === "neq") return current !== step.value;
  if (step.op === "gt") return Number(current) > Number(step.value);
  if (step.op === "lt") return Number(current) < Number(step.value);
  return step.value.split(",").map((item) => item.trim()).includes(current);
}

export function planAutomation(
  steps: AutomationStep[],
  ctx: Record<string, string>,
  startIndex = 0,
): AutomationRunPlan {
  const actions: AutomationAction[] = [];
  for (let index = startIndex; index < steps.length; index += 1) {
    const step = steps[index];
    if (step.kind === "acao") {
      actions.push({ type: step.action, config: step.config ?? {} });
      continue;
    }
    if (step.kind === "condicao") {
      if (!matches(step, ctx)) {
        return { status: "skipped", reason: `Condição não atendida: ${step.field} ${step.op} ${step.value}`, actions };
      }
      continue;
    }
    return {
      status: "waiting",
      days: step.days ?? 0,
      hours: step.hours ?? 0,
      resumeStep: index + 1,
      actions,
    };
  }
  return { status: "done", actions };
}

export const AUTOMATION_ENTITIES = ["negocio", "chamado", "atividade", "cliente", "usina", "fatura", "cobranca", "contrato"] as const;
export const AUTOMATION_EVENTS = ["criado", "atualizado", "excluido", "inativo"] as const;
export const AUTOMATION_ACTIONS = [
  "criar_tarefa",
  "enviar_email",
  "enviar_whatsapp",
  "editar_campo",
  "criar_documento",
  "criar_cliente",
  "criar_cobranca",
] as const;

/** D-Q61: catálogo inicial de condições. A lista original completa não foi capturada. */
export const CONDITION_FIELDS = [
  { field: "cobranca.status", label: "Status da cobrança" },
  { field: "negocio.status", label: "Status do negócio" },
  { field: "fatura.status", label: "Status da fatura" },
  { field: "chamado.status", label: "Status do chamado" },
  { field: "cliente.tag", label: "Tag do cliente" },
  { field: "campo", label: "Campo personalizado" },
] as const;
