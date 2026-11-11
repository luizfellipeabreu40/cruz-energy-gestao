import { addDays, addMonths, formatISODate, parseISODate, startOfMonth } from "../dates";
import type { CalcOptions, RuleInput } from "./types";
import { DEFAULT_CALC_OPTIONS } from "./types";

export function effectiveDueDays(rule: RuleInput, options: CalcOptions = DEFAULT_CALC_OPTIONS): number {
  if (rule.dueDays == null) {
    if (options.emptyDueDaysMode === "zero_days") return 0;
    return 0;
  }
  return rule.dueDays;
}

export function computeDueDate(
  rule: RuleInput,
  utilityDue: string | null,
  referenceMonth: string,
  options: CalcOptions = DEFAULT_CALC_OPTIONS,
): { dueDate: string | null; error: string | null } {
  const days = effectiveDueDays(rule, options);
  if (rule.dueDateType === "from_generation") {
    return { dueDate: addDays(options.generatedOn, days), error: null };
  }
  if (rule.dueDateType === "fixed_day") {
    const day = days > 0 ? days : 1;
    const base =
      options.fixedDayMonth === "month_after_reference"
        ? addMonths(startOfMonth(referenceMonth), 1)
        : startOfMonth(referenceMonth);
    const { y, m } = parseISODate(base);
    const last = parseISODate(addDays(addMonths(formatISODate(y, m, 1), 1), -1)).d;
    return { dueDate: formatISODate(y, m, Math.min(day, last)), error: null };
  }
  if (!utilityDue) {
    return { dueDate: null, error: "Data de vencimento inválida: fatura sem vencimento." };
  }
  if (rule.dueDateType === "days_after") {
    return { dueDate: addDays(utilityDue, days), error: null };
  }
  return { dueDate: addDays(utilityDue, -days), error: null };
}

export function assertDueDateNotInPast(dueDate: string, today: string): string | null {
  if (dueDate.slice(0, 10) < today.slice(0, 10)) {
    return "O vencimento não pode ser anterior a hoje.";
  }
  return null;
}
