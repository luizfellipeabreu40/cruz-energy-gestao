import type { BillInput, RuleInput, UcInput } from "@/domain/billing/types";
import type { billingRuleGroups, commissionRuleGroups, consumerUnits, customers, energyBills, investorRuleGroups } from "@/db/schema";

export function num(value: string | number | null | undefined, fallback = 0): number {
  if (value == null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function ruleFromRow(row: typeof billingRuleGroups.$inferSelect): RuleInput {
  return {
    id: row.id,
    name: row.name,
    billingKind: row.billingKind as RuleInput["billingKind"],
    unifyByCustomer: row.unifyByCustomer,
    dueDateType: row.dueDateType as RuleInput["dueDateType"],
    dueDays: row.dueDays,
    fixedTariffEnabled: row.fixedTariffEnabled,
    fixedTariffHfp: row.fixedTariffHfp == null ? null : num(row.fixedTariffHfp),
    fixedTariffHp: row.fixedTariffHp == null ? null : num(row.fixedTariffHp),
    interestPct: num(row.interestPct),
    fineType: row.fineType as RuleInput["fineType"],
    fineValue: num(row.fineValue),
    gd2Discount: row.gd2Discount,
    generatorUnitRule: row.generatorUnitRule,
    additionalCostType: row.additionalCostType as RuleInput["additionalCostType"],
    additionalCostValue: num(row.additionalCostValue),
    attachUtilityBill: row.attachUtilityBill,
    pisCofinsExemption: row.pisCofinsExemption,
    billOnTotalInvoiceValue: row.billOnTotalInvoiceValue,
    fullTariffWithoutIcmsExemption: row.fullTariffWithoutIcmsExemption,
    noDiscountDuringGrace: row.noDiscountDuringGrace,
    specificTariffEnabled: row.specificTariffEnabled,
    specificTariffValue: row.specificTariffValue == null ? null : num(row.specificTariffValue),
    tariffWithoutFlag: row.tariffWithoutFlag,
    paymentPlatform: row.paymentPlatform,
  };
}

export function ucFromRow(row: typeof consumerUnits.$inferSelect): UcInput {
  return {
    id: row.id,
    numeroInstalacao: row.numeroInstalacao,
    nome: row.nome,
    discountPercentage: row.discountPercentage == null ? null : num(row.discountPercentage),
    discountInGracePct: row.discountInGracePct == null ? null : num(row.discountInGracePct),
    compensationPercentage: row.compensationPercentage == null ? null : num(row.compensationPercentage),
    contractStart: row.contractStart,
    graceMonths: row.graceMonths,
    unidadeGeradora: row.unidadeGeradora,
  };
}

export function billFromRow(row: typeof energyBills.$inferSelect): BillInput {
  const blocks = row.tariffBlocks ?? {};
  return {
    accountValue: num(row.accountValue),
    publicLighting: num(row.publicLighting),
    otherValues: num(row.otherValues),
    fines: num(row.fines),
    otherValuesSpe: num(row.otherValuesSpe),
    gd2DiscountValue: num(row.gdDiscountValue),
    pisCofinsOnCompensated: num(row.pisCofinsOnCompensated),
    compensatedValue: num(row.compensatedValue),
    dueDate: row.dueDate,
    referenceMonth: String(row.referenceMonth),
    generatorUnit: row.generatorUnit,
    simultaneousKwh: num(row.simultaneousKwh),
    hasFlagItems: (row.flagItems ?? []).length > 0,
    contractedDemandKwh: blocks.hfp?.contractedDemandKwh ?? null,
    billedDemandKwh: blocks.hfp?.billedDemandKwh ?? null,
    blocks: (["hfp", "hp", "hr", "hi"] as const)
      .filter((post) => blocks[post])
      .map((post) => ({
        post,
        consumptionKwh: num(blocks[post].consumptionKwh),
        compensatedKwh: num(blocks[post].compensatedKwh),
        uncompensatedKwh: num(blocks[post].uncompensatedKwh),
        injectionKwh: num(blocks[post].injectionKwh),
        creditBalanceKwh: num(blocks[post].creditBalanceKwh),
        fullTariff: num(blocks[post].fullTariff),
        compensationTariff: blocks[post].compensationTariff ?? null,
        tariffWithoutFlags: blocks[post].tariffWithoutFlags ?? null,
        compensationTariffWithoutFlags: blocks[post].compensationTariffWithoutFlags ?? null,
        icmsComponentA: blocks[post].icmsComponentA ?? null,
        icmsComponentB: blocks[post].icmsComponentB ?? null,
      })),
  };
}

export function customerDocument(row: { cpf: string | null; cnpj: string | null }) {
  return row.cnpj || row.cpf || "";
}

export function commissionFromRow(row: typeof commissionRuleGroups.$inferSelect) {
  return {
    firstType: row.firstType as "fixed" | "percent" | "not_applicable" | "account_default",
    firstValue: num(row.firstValue),
    recurringType: row.recurringType as "fixed" | "percent" | "not_applicable" | "account_default",
    recurringValue: num(row.recurringValue),
  };
}

export function investorFromRow(row: typeof investorRuleGroups.$inferSelect) {
  return {
    type: row.type as "fixed_per_kwh_injected" | "fixed_per_kwh_compensated" | "revenue_percentage",
    value: num(row.value),
    deductGeneratorBill: row.deductGeneratorBill,
    onlyRealizedRevenue: row.onlyRealizedRevenue,
    grouping: row.grouping,
    dynamicDeduction: row.dynamicDeduction,
    name: row.name,
    id: row.id,
  };
}

export type OrgSettings = {
  prBelowPct: number;
  prAbovePct: number | null;
  prAlertZero: boolean;
  prAlertEveryDays: number;
  overdueMode: "daily_after_due" | "manual_only";
  rateioMode: "warn" | "block";
  investorMissingBills: "warn" | "block";
  auditToleranceKwh: number;
  avgConsumptionMonths: number;
  autoCaptureEnabled: boolean;
  law14300Notice: string;
  kgCo2PerKwh: number;
  treesPerKwh: number;
  kmAvoidedPerKwh: number;
  credentialErrorAfter: number;
  earlyPaymentDiscountEnabled: boolean;
  dashboardCards?: Record<string, boolean>;
  savedCustomerFilters?: { name: string; q: string }[];
};

export const DEFAULT_SETTINGS: OrgSettings = {
  prBelowPct: 80,
  prAbovePct: null,
  prAlertZero: true,
  prAlertEveryDays: 7,
  overdueMode: "daily_after_due",
  rateioMode: "warn",
  investorMissingBills: "warn",
  auditToleranceKwh: 0.01,
  avgConsumptionMonths: 12,
  autoCaptureEnabled: true,
  law14300Notice: "",
  kgCo2PerKwh: 0.075,
  treesPerKwh: 0.0005,
  kmAvoidedPerKwh: 4,
  credentialErrorAfter: 5,
  earlyPaymentDiscountEnabled: false,
};

export function settingsOf(raw: unknown): OrgSettings {
  const extra = raw && typeof raw === "object" ? (raw as Partial<OrgSettings>) : {};
  return { ...DEFAULT_SETTINGS, ...extra };
}
