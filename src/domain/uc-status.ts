export type UcBillingStatus = "sem_faturamento" | "nao_emitida" | "aguardando" | "recebido" | "vencido";

const PENDING = new Set(["pending", "pending_payment", "waiting_payment", "processing"]);
const PAID = new Set(["paid", "received", "received_in_cash", "received_in_bank_slip"]);
const OVERDUE = new Set(["overdue", "unpaid"]);

export function ucBillingStatus(
  charges: { status: string; month: string }[],
  month: string,
  billable: boolean,
): UcBillingStatus {
  if (!billable) return "sem_faturamento";
  const monthCharges = charges.filter((charge) => charge.month.slice(0, 7) === month.slice(0, 7));
  if (monthCharges.some((charge) => OVERDUE.has(charge.status))) return "vencido";
  if (monthCharges.some((charge) => PENDING.has(charge.status))) return "aguardando";
  if (monthCharges.some((charge) => PAID.has(charge.status))) return "recebido";
  return "nao_emitida";
}

export function chargeDisplayStatus(status: string): "Pendente" | "Pago" | "Vencido" | "Cancelado" | "Reembolsado" | "Encerrado" {
  if (PENDING.has(status)) return "Pendente";
  if (PAID.has(status)) return "Pago";
  if (OVERDUE.has(status)) return "Vencido";
  if (status === "canceled") return "Cancelado";
  if (status === "refunded") return "Reembolsado";
  return "Encerrado";
}

export function isPaidStatus(status: string): boolean {
  return PAID.has(status);
}
