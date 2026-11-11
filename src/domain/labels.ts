export const BILL_STATUS: Record<number, string> = {
  0: "Pendente",
  1: "Processado",
  2: "Erro",
  3: "Aguardando geradora",
  4: "Aguardando registro do cliente",
  5: "Aguardando processamento",
  6: "Não capturada",
};

export const CONNECTION_TYPES = [
  { value: 1, label: "Monofásica" },
  { value: 2, label: "Bifásica" },
  { value: 3, label: "Trifásica" },
];

/** Mapeamento visto no bundle da tela (Q-07 parcialmente respondido pela API interna). */
export const TARIFF_MODALITIES = [
  { value: 1, label: "A1" },
  { value: 3, label: "A2" },
  { value: 2, label: "A3" },
  { value: 4, label: "A3a" },
  { value: 5, label: "A4" },
  { value: 6, label: "AS" },
  { value: 10, label: "B1" },
  { value: 7, label: "B2" },
  { value: 8, label: "B3" },
  { value: 9, label: "B4" },
];

export const SUBCLASSES = [
  { value: 1, label: "Comum" },
  { value: 2, label: "Irrigação noturna" },
];

export const PLANT_STATUS_LABEL: Record<string, string> = {
  normal: "Normal",
  offline: "Offline",
  parcialmente_offline: "Parcialmente offline",
  alarme: "Alarme",
  sem_comunicacao: "Sem comunicação",
  aguardando_integracao: "Aguardando integração",
};

export const UC_BILLING_LABEL: Record<string, string> = {
  sem_faturamento: "Sem faturamento",
  nao_emitida: "Cobrança não emitida",
  aguardando: "Aguardando pagamento",
  recebido: "Pago",
  vencido: "Vencido",
};

export const CHARGE_STATUS_LABEL: Record<string, string> = {
  processing: "Processando",
  paid: "Pago",
  waiting_payment: "Aguardando pagamento",
  pending_payment: "Aguardando pagamento",
  pending: "Pendente",
  received: "Pago",
  overdue: "Vencido",
  received_in_cash: "Recebido em dinheiro",
  received_in_bank_slip: "Recebido em boleto",
  refunded: "Reembolsado",
  unpaid: "Não pago",
  canceled: "Cancelado",
  ended: "Encerrado",
};

export const ROLES = [
  { value: "owner", label: "Proprietário" },
  { value: "admin", label: "Administrador" },
  { value: "membro", label: "Membro" },
  { value: "cliente", label: "Cliente" },
] as const;

export type Role = (typeof ROLES)[number]["value"];

/** D-Q57: nomes não foram capturados. Estes nove interruptores cobrem o que a ajuda descreve e o que a operação precisa. */
export const PERMISSION_TOGGLES = [
  { key: "restrictDealsByAssignee", label: "Restringir negócios ao responsável" },
  { key: "restrictPlantsByAssignee", label: "Restringir usinas ao responsável" },
  { key: "restrictPaymentLinks", label: "Restringir links de pagamento" },
  { key: "viewFinancials", label: "Ver valores financeiros" },
  { key: "viewDocuments", label: "Ver CPF e CNPJ" },
  { key: "manageCharges", label: "Gerar e baixar cobranças" },
  { key: "manageRules", label: "Editar regras de cobrança" },
  { key: "manageUsers", label: "Gerenciar usuários" },
  { key: "exportData", label: "Exportar dados" },
] as const;

export const TASK_TYPES = ["Ligação", "WhatsApp", "Reunião", "Email"];
export const TASK_PRIORITIES = [
  { value: "LOW", label: "Baixa" },
  { value: "MEDIUM", label: "Média" },
  { value: "HIGH", label: "Alta" },
];
export const TICKET_TYPES = ["Troca de módulo", "Manutenção preventiva", "Troca de inversor"];
export const TICKET_STATUSES = [
  { value: "aberto", label: "Aberto" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "concluido", label: "Concluído" },
];
export const DEAL_STATUSES = [
  { value: "OPEN", label: "Aberto" },
  { value: "WON", label: "Ganho" },
  { value: "LOST", label: "Perdido" },
];

export const DUE_DATE_LABEL: Record<string, string> = {
  from_generation: "A partir da data de geração",
  days_before: "Dias antes da data de vencimento da fatura",
  days_after: "Dias após a data de vencimento da fatura",
  fixed_day: "Dia fixo do mês",
};

export const BILLING_KIND_LABEL: Record<string, string> = {
  unified: "Unificadas",
  separate: "Separadas",
  unified_per_customer_and_separate: "Unificada por cliente + separadas",
};

export function modalityLabel(value: number | null | undefined): string {
  return TARIFF_MODALITIES.find((item) => item.value === value)?.label ?? "—";
}

export function connectionLabel(value: number | null | undefined): string {
  return CONNECTION_TYPES.find((item) => item.value === value)?.label ?? "—";
}

export function maskDocument(value: string | null | undefined, canView: boolean): string {
  if (!value) return "—";
  if (canView) return value;
  const digits = value.replace(/\D/g, "");
  if (digits.length <= 4) return "•••";
  return `${"•".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}
