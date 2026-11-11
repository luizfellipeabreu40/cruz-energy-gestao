export const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function parseTags(raw: string | null | undefined): string[] {
  return String(raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseMonthlyEstimates(values: Array<string | number | null | undefined>): number[] {
  return Array.from({ length: 12 }, (_, index) => {
    const value = Number(String(values[index] ?? "").replace(",", "."));
    return Number.isFinite(value) ? value : 0;
  });
}

export function emptyToNull(raw: FormDataEntryValue | string | null | undefined): string | null {
  const value = String(raw ?? "").trim();
  return value ? value : null;
}

export function parseOptionalNumber(raw: FormDataEntryValue | string | null | undefined): number | null {
  const value = String(raw ?? "").trim().replace(",", ".");
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function discountChangeNote(before: number | null, after: number | null): string {
  const left = before == null ? "—" : `${before}%`;
  const right = after == null ? "—" : `${after}%`;
  return `${left} → ${right}`;
}

export function suggestInboxReply(name: string, subject: string): string {
  const who = name.trim() || "olá";
  return `Olá, ${who}. Recebemos sua mensagem sobre "${subject}". Vamos conferir e retornar por aqui. Equipe Cruz Energy.`;
}

export function tasksInMonth(tasks: { id: string; dueDate: string | null }[], month: string): Record<number, string[]> {
  const buckets: Record<number, string[]> = {};
  for (const task of tasks) {
    if (!task.dueDate || !task.dueDate.startsWith(month)) continue;
    const day = Number(task.dueDate.slice(8, 10));
    buckets[day] = [...(buckets[day] ?? []), task.id];
  }
  return buckets;
}

export const CUSTOMER_COLUMNS = ["Sem status", "Aguardando conexão", "Aguardando pagamento", "Vencido", "Pago"] as const;
export type CustomerColumn = (typeof CUSTOMER_COLUMNS)[number];

export function customerColumn(customFields: Record<string, string> | null | undefined, ucStatuses: string[]): CustomerColumn {
  const chosen = customFields?.quadro;
  if (chosen && (CUSTOMER_COLUMNS as readonly string[]).includes(chosen)) return chosen as CustomerColumn;
  if (ucStatuses.includes("vencido")) return "Vencido";
  if (ucStatuses.includes("aguardando")) return "Aguardando pagamento";
  if (ucStatuses.includes("nao_emitida")) return "Aguardando conexão";
  if (ucStatuses.includes("recebido")) return "Pago";
  return "Sem status";
}

export function assertMerge(sourceId: string, targetId: string): string | null {
  if (!sourceId || !targetId) return "Escolha os dois cadastros.";
  if (sourceId === targetId) return "Não dá para mesclar um cadastro com ele mesmo.";
  return null;
}
