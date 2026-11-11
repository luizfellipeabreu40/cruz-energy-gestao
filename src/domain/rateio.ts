import { kwh } from "./money";

export function rateioAvailability(percentages: number[]): { used: number; available: number; exceeds: boolean } {
  const used = kwh(percentages.reduce((acc, value) => acc + value, 0));
  const available = kwh(100 - used);
  return { used, available, exceeds: used > 100 };
}

/** D-Q18: padrão avisa e permite gravar. `block` recusa. */
export function rateioDecision(percentages: number[], mode: "warn" | "block" = "warn"): { ok: boolean; warning?: string } {
  const availability = rateioAvailability(percentages);
  if (!availability.exceeds) return { ok: true };
  const warning = `Rateio acima de 100%. Disponível: ${availability.available}%.`;
  if (mode === "block") return { ok: false, warning };
  return { ok: true, warning };
}

export function duplicatePriorities(priorities: Array<number | null | undefined>): number[] {
  const seen = new Map<number, number>();
  for (const value of priorities) {
    if (value == null) continue;
    seen.set(value, (seen.get(value) ?? 0) + 1);
  }
  return [...seen.entries()].filter(([, count]) => count > 1).map(([value]) => value);
}

export function allocateByPercentage(surplusKwh: number, allocations: { id: string; percentage: number }[]) {
  return allocations.map((item) => ({
    id: item.id,
    kwh: kwh((surplusKwh * item.percentage) / 100),
  }));
}

/** A UC de maior prioridade (menor número) compensa o próprio consumo; o restante segue. */
export function allocateByPriority(
  surplusKwh: number,
  units: { id: string; priority: number; consumptionKwh: number }[],
): { id: string; kwh: number }[] {
  const ordered = [...units].sort((a, b) => a.priority - b.priority);
  let remaining = surplusKwh;
  return ordered.map((unit) => {
    const taken = Math.min(Math.max(unit.consumptionKwh, 0), Math.max(remaining, 0));
    remaining = kwh(remaining - taken);
    return { id: unit.id, kwh: kwh(taken) };
  });
}
