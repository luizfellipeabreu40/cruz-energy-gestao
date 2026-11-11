import { kwh, money, dec } from "./money";

export function simultaneousKwh(generationKwh: number, injectedKwh: number): number {
  return kwh(Math.max(0, generationKwh - injectedKwh));
}

export function generatorConsumptionTotal(billConsumptionKwh: number, simultaneous: number): number {
  return kwh(billConsumptionKwh + simultaneous);
}

export function calculateSavings(input: {
  simultaneousKwh: number;
  fullTariff: number;
  posts: { compensatedKwh: number; compensationTariff: number }[];
}): { simultaneousValue: string; compensatedValue: string; total: string } {
  const simultaneousValue = money(dec(input.simultaneousKwh).times(input.fullTariff));
  const compensated = input.posts.reduce(
    (acc, post) => acc.plus(dec(post.compensatedKwh).times(post.compensationTariff)),
    dec(0),
  );
  const compensatedValue = money(compensated);
  return {
    simultaneousValue,
    compensatedValue,
    total: money(dec(simultaneousValue).plus(compensatedValue)),
  };
}

/** D-Q59: fatores editáveis. Valores iniciais são aproximação de painel, não um fator oficial confirmado. */
export const DEFAULT_EQUIVALENCE_FACTORS = {
  kgCo2PerKwh: 0.075,
  treesPerKwh: 0.0005,
  kmAvoidedPerKwh: 4,
};

export function equivalences(productionKwh: number, factors = DEFAULT_EQUIVALENCE_FACTORS) {
  return {
    kgCo2: kwh(productionKwh * factors.kgCo2PerKwh),
    trees: Number((productionKwh * factors.treesPerKwh).toFixed(4)),
    kmAvoided: kwh(productionKwh * factors.kmAvoidedPerKwh),
  };
}
