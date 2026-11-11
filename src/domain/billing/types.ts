export type TariffPost = "hfp" | "hp" | "hr" | "hi";

export type BillingKind = "unified" | "separate" | "unified_per_customer_and_separate";

export type DueDateType = "from_generation" | "days_before" | "days_after" | "fixed_day";

export type FineType = "fixed" | "percent";

export type TariffBlockInput = {
  post: TariffPost;
  consumptionKwh: number;
  compensatedKwh: number;
  uncompensatedKwh: number;
  injectionKwh: number;
  creditBalanceKwh: number;
  fullTariff: number;
  compensationTariff?: number | null;
  tariffWithoutFlags?: number | null;
  compensationTariffWithoutFlags?: number | null;
  /** Componentes do exemplo R06: tarifa cheia − (a − b). */
  icmsComponentA?: number | null;
  icmsComponentB?: number | null;
};

export type BillInput = {
  accountValue: number;
  publicLighting: number;
  otherValues: number;
  fines: number;
  otherValuesSpe: number;
  gd2DiscountValue: number;
  pisCofinsOnCompensated: number;
  /** Valor positivo da energia compensada na fatura da concessionária. */
  compensatedValue: number;
  dueDate: string | null;
  referenceMonth: string;
  generatorUnit: boolean;
  simultaneousKwh: number;
  hasFlagItems: boolean;
  blocks: TariffBlockInput[];
  contractedDemandKwh?: number | null;
  billedDemandKwh?: number | null;
};

export type UcInput = {
  id: string;
  numeroInstalacao: string;
  nome: string;
  discountPercentage: number | null;
  discountInGracePct: number | null;
  compensationPercentage: number | null;
  contractStart: string | null;
  graceMonths: number;
  unidadeGeradora: boolean;
};

export type RuleInput = {
  id: string;
  name: string;
  billingKind: BillingKind;
  /** R01 independente do preset de 3 tipos. O preset `unified_per_customer_and_separate` já liga este comportamento. */
  unifyByCustomer?: boolean;
  dueDateType: DueDateType;
  dueDays: number | null;
  fixedTariffEnabled: boolean;
  fixedTariffHfp: number | null;
  fixedTariffHp: number | null;
  interestPct: number;
  fineType: FineType;
  fineValue: number;
  gd2Discount: boolean;
  generatorUnitRule: boolean;
  additionalCostType: "none" | "fixed";
  additionalCostValue: number;
  attachUtilityBill: boolean;
  pisCofinsExemption: boolean;
  billOnTotalInvoiceValue: boolean;
  fullTariffWithoutIcmsExemption: boolean;
  noDiscountDuringGrace: boolean;
  specificTariffEnabled: boolean;
  specificTariffValue: number | null;
  tariffWithoutFlag: boolean;
  paymentPlatform: string;
};

export type ChargeLine = {
  code: string;
  label: string;
  block: "concessionaria" | "geradora";
  quantity?: string;
  rate?: string;
  amount: string;
  informational?: boolean;
  ucId?: string;
};

export type CalcOptions = {
  generatedOn: string;
  /**
   * D-Q22: ordem padrão — tarifa (fixa, se houver) × energia, depois desconto da UC, depois abatimento do GD II.
   * Outras ordens podem ser ligadas sem mudar o código de chamada.
   */
  combinationOrder: "fixed_then_discount_then_gd2";
  rounding: "per_line";
  /** D-Q23 */
  graceDiscountMode: "use_grace_discount_when_compensated";
  /** D-Q76: dias vazio equivale a zero (vencimento = âncora). */
  emptyDueDaysMode: "zero_days";
  /** D-Q24/Q76: dia fixo cai no mês seguinte ao de referência. */
  fixedDayMonth: "month_after_reference";
  /** D-Q86: HP vazio reutiliza a tarifa HFP. */
  hpTariffFallback: "use_hfp";
  /** D-Q25: o bloco da concessionária é demonstrativo; o total soma `accountValue` só na cobrança unificada. */
  utilityInclusion: "account_value_when_unified";
};

export const DEFAULT_CALC_OPTIONS: CalcOptions = {
  generatedOn: "2026-11-11",
  combinationOrder: "fixed_then_discount_then_gd2",
  rounding: "per_line",
  graceDiscountMode: "use_grace_discount_when_compensated",
  emptyDueDaysMode: "zero_days",
  fixedDayMonth: "month_after_reference",
  hpTariffFallback: "use_hfp",
  utilityInclusion: "account_value_when_unified",
};

export type ChargeDraft = {
  ruleId: string;
  ruleName: string;
  lines: ChargeLine[];
  generatorAmount: string;
  utilityAmount: string;
  total: string;
  inGrace: boolean;
  appliedDiscountPct: number | null;
  attachUtilityBill: boolean;
  banner: string | null;
  warnings: string[];
  dueDate: string | null;
  dueDateError: string | null;
  interestPct: number;
  fineType: FineType;
  fineValue: number;
  unifyWithUtility: boolean;
  unifyByCustomer: boolean;
};
