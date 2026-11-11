export type RuleRef = { id: string; name: string; source: "segmento" | "usina" | "conta" };

/** Segmento dinâmico > regra da usina > padrão da conta. */
export function resolveRule<T extends { id: string; name: string }>(input: {
  segment: T | null;
  plant: T | null;
  account: T | null;
}): { rule: T | null; source: RuleRef["source"] | null } {
  if (input.segment) return { rule: input.segment, source: "segmento" };
  if (input.plant) return { rule: input.plant, source: "usina" };
  if (input.account) return { rule: input.account, source: "conta" };
  return { rule: null, source: null };
}
