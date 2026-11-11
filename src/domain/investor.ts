import { money, dec } from "./money";

export type InvestorType = "fixed_per_kwh_injected" | "fixed_per_kwh_compensated" | "revenue_percentage";

export type InvestorInput = {
  type: InvestorType;
  value: number;
  deductGeneratorBill: boolean;
  onlyRealizedRevenue: boolean;
  generatorBillValue: number;
  injectedKwh: number;
  generatorCompensatedKwh: number;
  beneficiaryCompensatedKwh: number;
  paidChargesTotal: number;
  billedChargesTotal: number;
  missingBills: boolean;
  /** D-Q33: padrão avisa e gera marcado como incompleto. */
  missingBillsMode?: "warn" | "block";
  entries?: { kind: "despesa" | "ganho"; value: number }[];
};

export type InvestorResult = {
  revenueBase: string;
  gross: string;
  deduction: string;
  entriesNet: string;
  amount: string;
  blocked: boolean;
  incomplete: boolean;
  warnings: string[];
};

export function calculateInvestor(input: InvestorInput): InvestorResult {
  const warnings: string[] = [];
  const mode = input.missingBillsMode ?? "warn";
  let blocked = false;
  let incomplete = false;
  if (input.missingBills) {
    incomplete = true;
    warnings.push("Relatório incompleto: falta fatura de beneficiária no mês.");
    if (mode === "block") blocked = true;
  }

  let base = dec(0);
  let gross = dec(0);
  if (input.type === "revenue_percentage") {
    base = dec(input.onlyRealizedRevenue ? input.paidChargesTotal : input.billedChargesTotal);
    gross = base.times(input.value).dividedBy(100);
  } else if (input.type === "fixed_per_kwh_compensated") {
    base = dec(input.beneficiaryCompensatedKwh);
    gross = base.times(input.value);
  } else {
    base = dec(input.injectedKwh).minus(input.generatorCompensatedKwh);
    gross = base.times(input.value);
  }

  const deduction = input.deductGeneratorBill ? dec(input.generatorBillValue || 0) : dec(0);
  let entriesNet = dec(0);
  for (const entry of input.entries ?? []) {
    entriesNet = entry.kind === "ganho" ? entriesNet.plus(entry.value) : entriesNet.minus(entry.value);
  }
  const amount = gross.minus(deduction).plus(entriesNet);
  return {
    revenueBase: money(base),
    gross: money(gross),
    deduction: money(deduction),
    entriesNet: money(entriesNet),
    amount: money(amount),
    blocked,
    incomplete,
    warnings,
  };
}

export function investorAmountOrNull(result: InvestorResult): string | null {
  if (result.blocked) return null;
  return result.amount;
}
