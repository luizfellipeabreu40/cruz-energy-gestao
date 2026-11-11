import { daysBetween } from "../dates";
import { money, dec } from "../money";
import type { FineType } from "./types";

/**
 * Prévia local de multa e juros. D-Q26: o Asaas aplica depois do vencimento;
 * a prévia usa multa única + juros pró-rata de 30 dias.
 */
export function previewFineInterest(input: {
  amount: number | string;
  interestPct: number;
  fineType: FineType;
  fineValue: number;
  dueDate: string;
  asOf: string;
}): { fine: string; interest: string; total: string; days: number } {
  const days = Math.max(0, daysBetween(input.dueDate, input.asOf));
  if (days <= 0) return { fine: "0.00", interest: "0.00", total: "0.00", days: 0 };
  const amount = dec(input.amount);
  const fine =
    input.fineType === "percent" ? amount.times(input.fineValue).dividedBy(100) : dec(input.fineValue);
  const interest = amount.times(input.interestPct).dividedBy(100).times(days).dividedBy(30);
  const fineM = money(fine);
  const interestM = money(interest);
  return { fine: fineM, interest: interestM, total: money(dec(fineM).plus(interestM)), days };
}
