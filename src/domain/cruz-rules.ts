import type { RuleInput } from "./billing/types";

export const CRUZ_FIXED_TARIFF = 1.173556;

const common = {
  fixedTariffEnabled: true,
  fixedTariffHfp: CRUZ_FIXED_TARIFF,
  fixedTariffHp: null,
  interestPct: 1,
  fineType: "percent" as const,
  fineValue: 2,
  gd2Discount: true,
  generatorUnitRule: true,
  additionalCostType: "none" as const,
  additionalCostValue: 0,
  pisCofinsExemption: false,
  billOnTotalInvoiceValue: false,
  fullTariffWithoutIcmsExemption: false,
  noDiscountDuringGrace: false,
  specificTariffEnabled: false,
  specificTariffValue: null,
  tariffWithoutFlag: false,
  paymentPlatform: "ASAAS",
  unifyByCustomer: false,
};

export const CRUZ_BILLING_GROUPS: RuleInput[] = [
  {
    ...common,
    id: "boleto-unico",
    name: "Boleto único",
    billingKind: "unified",
    dueDateType: "days_before",
    dueDays: 1,
    attachUtilityBill: false,
  },
  {
    ...common,
    id: "boleto-unico-anexo",
    name: "Boleto único anexo Equatorial",
    billingKind: "unified",
    dueDateType: "days_before",
    dueDays: 2,
    attachUtilityBill: true,
  },
  {
    ...common,
    id: "boleto-separados",
    name: "Boleto separados",
    billingKind: "separate",
    dueDateType: "days_before",
    dueDays: null,
    attachUtilityBill: false,
  },
  {
    ...common,
    id: "boleto-separados-posterior",
    name: "Boleto separados - Vencimento Posterior",
    billingKind: "separate",
    dueDateType: "from_generation",
    dueDays: 1,
    attachUtilityBill: false,
  },
  {
    ...common,
    id: "regras-abc",
    name: "Regras ABC",
    billingKind: "unified_per_customer_and_separate",
    dueDateType: "fixed_day",
    dueDays: 5,
    attachUtilityBill: false,
  },
];

export const CRUZ_INVESTOR_GROUPS = [
  {
    id: "investidor-padrao",
    name: "Investidor padrão",
    type: "revenue_percentage" as const,
    value: 100,
    onlyRealizedRevenue: true,
    deductGeneratorBill: false,
    grouping: "competence_month" as const,
    dynamicDeduction: "not_applicable" as const,
  },
  {
    id: "usinas-locadas-liel",
    name: "Usinas Locadas (Liel)",
    type: "fixed_per_kwh_compensated" as const,
    value: 0.4698,
    onlyRealizedRevenue: true,
    deductGeneratorBill: true,
    grouping: "competence_month" as const,
    dynamicDeduction: "not_applicable" as const,
  },
];

export const CRUZ_COMMISSION = {
  id: "comissao-liel",
  name: "Comissão Liel",
  firstType: "not_applicable" as const,
  firstValue: 0,
  recurringType: "percent" as const,
  recurringValue: 5,
};

export const LAW_14300_NOTICE_PLACEHOLDER =
  "Texto do aviso da Lei 14.300 ainda não confirmado (Q-75). O aviso aparece nos interruptores de GD II e de unidade geradora e pode ser substituído em Configurações.";
