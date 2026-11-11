import { money, dec } from "./money";

export type CommissionType = "fixed" | "percent" | "not_applicable" | "account_default";

export type CommissionRule = {
  firstType: CommissionType;
  firstValue: number;
  recurringType: CommissionType;
  recurringValue: number;
};

export function resolveCommissionChoice(
  type: CommissionType,
  value: number,
  account: CommissionRule | null,
  isFirst: boolean,
): { type: Exclude<CommissionType, "account_default">; value: number } {
  if (type !== "account_default") return { type, value };
  if (!account) return { type: "not_applicable", value: 0 };
  return isFirst
    ? resolveCommissionChoice(account.firstType, account.firstValue, null, true)
    : resolveCommissionChoice(account.recurringType, account.recurringValue, null, false);
}

export function calculateCommission(input: {
  rule: CommissionRule;
  accountDefault?: CommissionRule | null;
  isFirstPaidCharge: boolean;
  chargeAmount: number | string;
  hasSeller: boolean;
}): { amount: string; applicable: boolean; type: string } {
  if (!input.hasSeller) return { amount: "0.00", applicable: false, type: "sem_vendedor" };
  const choice = resolveCommissionChoice(
    input.isFirstPaidCharge ? input.rule.firstType : input.rule.recurringType,
    input.isFirstPaidCharge ? input.rule.firstValue : input.rule.recurringValue,
    input.accountDefault ?? null,
    input.isFirstPaidCharge,
  );
  if (choice.type === "not_applicable") return { amount: "0.00", applicable: false, type: choice.type };
  if (choice.type === "fixed") return { amount: money(choice.value), applicable: true, type: choice.type };
  return { amount: money(dec(input.chargeAmount).times(choice.value).dividedBy(100)), applicable: true, type: choice.type };
}

/** D-Q32: comissão é estornada se a cobrança for cancelada ou reembolsada. Um vendedor (o responsável do cliente). */
export function shouldReverseCommission(nextStatus: string): boolean {
  return nextStatus === "canceled" || nextStatus === "refunded";
}
