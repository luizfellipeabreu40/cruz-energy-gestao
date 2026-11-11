export type PolicyBase = "policy_discount" | "avg_consumption" | "full_tariff" | "compensation_tariff";
export type PolicyOp = "add" | "sub" | "mul" | "div";

export function applyCommercialPolicy(input: {
  pricingType: "fixo" | "formula";
  fixedPrice?: number;
  base: PolicyBase;
  op: PolicyOp;
  operand: number;
  context: { policyDiscount: number; avgConsumption: number; fullTariff: number; compensationTariff: number };
  bonusEnabled?: boolean;
  bonusType?: "fixo" | "percent";
  bonusValue?: number;
}): number {
  if (input.pricingType === "fixo") return input.fixedPrice ?? 0;
  const bases = {
    policy_discount: input.context.policyDiscount,
    avg_consumption: input.context.avgConsumption,
    full_tariff: input.context.fullTariff,
    compensation_tariff: input.context.compensationTariff,
  };
  const base = bases[input.base];
  let value = base;
  if (input.op === "add") value = base + input.operand;
  if (input.op === "sub") value = base - input.operand;
  if (input.op === "mul") value = base * input.operand;
  if (input.op === "div") value = input.operand === 0 ? base : base / input.operand;
  if (input.bonusEnabled && input.bonusValue) {
    value += input.bonusType === "percent" ? value * (input.bonusValue / 100) : input.bonusValue;
  }
  return Math.round(value * 100) / 100;
}
