import Decimal from "decimal.js";
import type { RuleInput, TariffBlockInput } from "./types";

/** R06 desabilitada: tarifa cheia − (componente A − componente B). */
export function compensationTariffFromComponents(full: number, componentA: number, componentB: number): string {
  return new Decimal(full).minus(new Decimal(componentA).minus(componentB)).toString();
}

export function pickTariff(block: TariffBlockInput, rule: RuleInput): Decimal {
  if (rule.specificTariffEnabled && rule.specificTariffValue != null) {
    return new Decimal(rule.specificTariffValue);
  }
  if (rule.fixedTariffEnabled && rule.fixedTariffHfp != null) {
    if (block.post === "hp") {
      if (rule.fixedTariffHp != null) return new Decimal(rule.fixedTariffHp);
      return new Decimal(rule.fixedTariffHfp);
    }
    return new Decimal(rule.fixedTariffHfp);
  }
  const useFull = rule.fullTariffWithoutIcmsExemption;
  if (rule.tariffWithoutFlag) {
    const without = useFull ? block.tariffWithoutFlags : block.compensationTariffWithoutFlags;
    if (without != null) return new Decimal(without);
  }
  if (useFull) return new Decimal(block.fullTariff);
  if (block.compensationTariff != null) return new Decimal(block.compensationTariff);
  if (block.icmsComponentA != null && block.icmsComponentB != null) {
    return new Decimal(compensationTariffFromComponents(block.fullTariff, block.icmsComponentA, block.icmsComponentB));
  }
  return new Decimal(block.fullTariff);
}

export function compensatedQuantity(block: TariffBlockInput, rule: RuleInput, ucIsGenerator: boolean, simultaneousKwh: number): Decimal {
  let qty = new Decimal(block.compensatedKwh || 0);
  if (rule.generatorUnitRule && ucIsGenerator && block.post === "hfp") {
    qty = qty.plus(simultaneousKwh || 0);
  }
  return qty;
}
