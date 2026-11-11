import type { BillInput, RuleInput, UcInput } from "./types";

export type EligibilityReason = { code: string; label: string };

export type Eligibility = {
  status: "apto" | "nao_apto" | "ja_cobrado";
  reasons: EligibilityReason[];
};

export function assessEligibility(input: {
  customer: { name?: string | null; email?: string | null; document?: string | null; phone?: string | null };
  uc: UcInput;
  bill: BillInput | null;
  billStatus?: number | null;
  alreadyBilled: boolean;
  rule: RuleInput;
  dueDateError?: string | null;
  gatewayReady: boolean;
  kind: "demonstrativo" | "cobranca";
  total?: string | null;
}): Eligibility {
  if (input.alreadyBilled) {
    return { status: "ja_cobrado", reasons: [{ code: "ALREADY_BILLED", label: "Cobrança gerada" }] };
  }
  const reasons: EligibilityReason[] = [];
  const customer = input.customer;
  if (!customer.name?.trim()) reasons.push({ code: "MISSING_NAME", label: "Cliente sem nome" });
  if (!customer.email?.trim()) reasons.push({ code: "MISSING_EMAIL", label: "Cliente sem e-mail" });
  if (!customer.document?.trim()) reasons.push({ code: "MISSING_DOCUMENT", label: "Cliente sem CPF/CNPJ" });
  if (!customer.phone?.trim()) reasons.push({ code: "MISSING_PHONE", label: "Cliente sem telefone" });
  if (!input.uc.numeroInstalacao?.trim()) reasons.push({ code: "MISSING_INSTALLATION", label: "UC sem número de instalação" });
  if (input.uc.compensationPercentage == null) {
    reasons.push({ code: "MISSING_COMPENSATION", label: "Percentual de compensação ausente" });
  }
  if (input.uc.discountPercentage == null) {
    reasons.push({ code: "DISCOUNT_PERCENTAGE_MISSING", label: "Percentual de desconto ausente" });
  }
  if (!input.uc.contractStart) reasons.push({ code: "MISSING_CONTRACT_START", label: "UC sem data de início do contrato" });
  if (!input.bill) reasons.push({ code: "ENERGY_BILL_NOT_FOUND", label: "Conta de energia não encontrada" });
  if (input.billStatus === 2) reasons.push({ code: "BILL_IN_ERROR", label: "Fatura com erro de auditoria" });
  if (input.rule.tariffWithoutFlag && input.bill && !input.bill.hasFlagItems) {
    reasons.push({ code: "FLAG_ITEMS_MISSING", label: "Fatura sem itens de bandeira" });
  }
  if (input.dueDateError) reasons.push({ code: "DUE_DATE_INVALID", label: input.dueDateError });
  if (input.kind === "cobranca" && !input.gatewayReady) {
    reasons.push({ code: "GATEWAY_MISSING", label: "Integração de pagamento ausente" });
  }
  if (input.total != null && Number(input.total) <= 0) {
    reasons.push({ code: "CHARGE_VALUE_INVALID", label: "Valor de cobrança inválido" });
  }
  return { status: reasons.length ? "nao_apto" : "apto", reasons };
}
