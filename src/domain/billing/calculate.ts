import { isWithinGrace } from "../dates";
import { addMoney, dec, money, subMoney, sumMoney } from "../money";
import { computeDueDate } from "./due-date";
import { compensatedQuantity, pickTariff } from "./tariff";
import {
  DEFAULT_CALC_OPTIONS,
  type BillInput,
  type CalcOptions,
  type ChargeDraft,
  type ChargeLine,
  type RuleInput,
  type TariffBlockInput,
  type UcInput,
} from "./types";

const BANNER = "NÃO REALIZAR O PAGAMENTO DESTA FATURA";

export type BillingItem = { uc: UcInput; bill: BillInput };

function sumBlock(blocks: TariffBlockInput[], field: keyof TariffBlockInput): number {
  return blocks.reduce((acc, block) => acc + Number(block[field] || 0), 0);
}

function utilityLines(item: BillingItem): ChargeLine[] {
  const { uc, bill } = item;
  const consumption = sumBlock(bill.blocks, "consumptionKwh");
  const tariff = bill.blocks[0]?.fullTariff ?? 0;
  const consumedAmount = money(dec(consumption).times(tariff));
  const credit = bill.blocks.reduce((max, block) => Math.max(max, block.creditBalanceKwh || 0), 0);
  return [
    {
      code: "utility_consumption",
      label: "kWh consumido × tarifa",
      block: "concessionaria",
      quantity: String(consumption),
      rate: String(tariff),
      amount: consumedAmount,
      informational: true,
      ucId: uc.id,
    },
    {
      code: "utility_compensated",
      label: "Energia compensada",
      block: "concessionaria",
      quantity: String(sumBlock(bill.blocks, "compensatedKwh")),
      amount: money(dec(bill.compensatedValue || 0).neg()),
      informational: true,
      ucId: uc.id,
    },
    {
      code: "utility_lighting",
      label: "Iluminação pública",
      block: "concessionaria",
      amount: money(bill.publicLighting || 0),
      informational: true,
      ucId: uc.id,
    },
    {
      code: "utility_other",
      label: "Outros valores e multas",
      block: "concessionaria",
      amount: money(dec(bill.otherValues || 0).plus(bill.fines || 0)),
      informational: true,
      ucId: uc.id,
    },
    {
      code: "utility_credit_balance",
      label: "Saldo de crédito",
      block: "concessionaria",
      quantity: String(credit),
      amount: "0.00",
      informational: true,
      ucId: uc.id,
    },
  ];
}

function discountPct(rule: RuleInput, uc: UcInput, bill: BillInput, inGrace: boolean): number {
  if (rule.specificTariffEnabled) return 0;
  if (inGrace && uc.discountInGracePct != null) return uc.discountInGracePct;
  return uc.discountPercentage ?? 0;
}

function energyGross(rule: RuleInput, uc: UcInput, bill: BillInput): { gross: string; quantity: string; rate: string } {
  let raw = dec(0);
  let qty = dec(0);
  let rateShown = "";
  const useConsumption = rule.billOnTotalInvoiceValue;
  for (const block of bill.blocks) {
    const rate = pickTariff(block, rule);
    const q = useConsumption ? dec(block.consumptionKwh || 0) : compensatedQuantity(block, rule, uc.unidadeGeradora, bill.simultaneousKwh || 0);
    raw = raw.plus(q.times(rate));
    qty = qty.plus(q);
    rateShown = rate.toString();
  }
  if (bill.blocks.length === 0 && rule.specificTariffEnabled && rule.specificTariffValue != null) {
    const q = dec(0);
    raw = q.times(rule.specificTariffValue);
  }
  return { gross: money(raw), quantity: qty.toString(), rate: rateShown };
}

export function unifiesWithUtility(rule: RuleInput): boolean {
  return rule.billingKind === "unified";
}

export function unifiesByCustomer(rule: RuleInput): boolean {
  return rule.billingKind === "unified_per_customer_and_separate" || rule.unifyByCustomer === true;
}

export function calculateChargeGroup(
  rule: RuleInput,
  items: BillingItem[],
  options: CalcOptions = DEFAULT_CALC_OPTIONS,
): ChargeDraft {
  const warnings: string[] = [];
  const lines: ChargeLine[] = [];
  let generator = "0.00";
  let anyGrace = false;
  let applied: number | null = null;
  const reference = items[0]?.bill.referenceMonth ?? options.generatedOn;
  const utilityDue = items.map((item) => item.bill.dueDate).filter(Boolean).sort()[0] ?? null;

  for (const item of items) {
    lines.push(...utilityLines(item));
    const inGrace = isWithinGrace(item.uc.contractStart, item.uc.graceMonths, item.bill.referenceMonth);
    if (inGrace) anyGrace = true;
    const compensated = sumBlock(item.bill.blocks, "compensatedKwh");
    const graceFullBill = rule.noDiscountDuringGrace && inGrace && compensated <= 0 && !item.uc.unidadeGeradora;

    if (graceFullBill) {
      const amount = money(item.bill.accountValue || 0);
      lines.push({
        code: "gen_grace_utility",
        label: "Fatura da concessionária na carência",
        block: "geradora",
        amount,
        ucId: item.uc.id,
      });
      generator = addMoney(generator, amount);
      applied = 0;
      continue;
    }

    if (rule.billOnTotalInvoiceValue) {
      const energy = energyGross(rule, item.uc, item.bill);
      const base = money(
        dec(energy.gross).plus(item.bill.publicLighting || 0).plus(item.bill.fines || 0).plus(item.bill.otherValues || 0),
      );
      const pct = discountPct(rule, item.uc, item.bill, inGrace);
      applied = pct;
      const discount = money(dec(base).times(pct).dividedBy(100));
      const net = subMoney(base, discount);
      lines.push(
        {
          code: "gen_energy",
          label: "Consumo total × tarifa cheia",
          block: "geradora",
          quantity: energy.quantity,
          rate: energy.rate,
          amount: energy.gross,
          ucId: item.uc.id,
        },
        {
          code: "gen_r05_extras",
          label: "Iluminação pública, multas e outros",
          block: "geradora",
          amount: money(dec(item.bill.publicLighting || 0).plus(item.bill.fines || 0).plus(item.bill.otherValues || 0)),
          ucId: item.uc.id,
        },
        {
          code: "gen_discount",
          label: `Desconto do cliente (${pct}%)`,
          block: "geradora",
          amount: money(dec(discount).neg()),
          ucId: item.uc.id,
        },
      );
      generator = addMoney(generator, net);
    } else {
      const energy = energyGross(rule, item.uc, item.bill);
      const pct = discountPct(rule, item.uc, item.bill, inGrace);
      applied = pct;
      const discount = rule.specificTariffEnabled ? "0.00" : money(dec(energy.gross).times(pct).dividedBy(100));
      const gd2 = rule.gd2Discount ? money(item.bill.gd2DiscountValue || 0) : "0.00";
      const pis = rule.pisCofinsExemption ? money(item.bill.pisCofinsOnCompensated || 0) : "0.00";
      lines.push({
        code: "gen_energy",
        label: item.uc.unidadeGeradora && rule.generatorUnitRule ? "Energia compensada e simultânea × tarifa" : "Energia compensada × tarifa",
        block: "geradora",
        quantity: energy.quantity,
        rate: energy.rate,
        amount: energy.gross,
        ucId: item.uc.id,
      });
      if (!rule.specificTariffEnabled) {
        lines.push({
          code: "gen_discount",
          label: `Desconto do cliente (${pct}%)`,
          block: "geradora",
          amount: money(dec(discount).neg()),
          ucId: item.uc.id,
        });
      }
      if (rule.gd2Discount) {
        lines.push({
          code: "gen_gd2",
          label: "Desconto GD II",
          block: "geradora",
          amount: money(dec(gd2).neg()),
          ucId: item.uc.id,
        });
      }
      if (rule.pisCofinsExemption) {
        lines.push({
          code: "gen_pis_cofins",
          label: "Dedução de PIS/COFINS da energia compensada",
          block: "geradora",
          amount: money(dec(pis).neg()),
          ucId: item.uc.id,
        });
      }
      const net = subMoney(subMoney(subMoney(energy.gross, discount), gd2), pis);
      generator = addMoney(generator, net);
    }

    if (item.bill.otherValuesSpe) {
      const spe = money(item.bill.otherValuesSpe);
      lines.push({
        code: "gen_spe",
        label: "Outros valores SPE",
        block: "geradora",
        amount: spe,
        ucId: item.uc.id,
      });
      generator = addMoney(generator, spe);
    }
  }

  if (rule.additionalCostType === "fixed" && rule.additionalCostValue) {
    const extra = money(rule.additionalCostValue);
    lines.push({ code: "gen_additional", label: "Custo adicional", block: "geradora", amount: extra });
    generator = addMoney(generator, extra);
  }

  const unifyUtility = unifiesWithUtility(rule) && !rule.billOnTotalInvoiceValue;
  let utilityAmount = "0.00";
  if (unifyUtility) {
    for (const item of items) {
      const graceFull =
        rule.noDiscountDuringGrace &&
        isWithinGrace(item.uc.contractStart, item.uc.graceMonths, item.bill.referenceMonth) &&
        sumBlock(item.bill.blocks, "compensatedKwh") <= 0;
      if (graceFull) continue;
      const amount = money(item.bill.accountValue || 0);
      utilityAmount = addMoney(utilityAmount, amount);
      lines.push({
        code: "gen_utility_bill",
        label: "Fatura da concessionária",
        block: "geradora",
        amount,
        ucId: item.uc.id,
      });
    }
  }

  const due = computeDueDate(rule, utilityDue, reference, options);
  if (due.error) warnings.push(due.error);
  if (rule.tariffWithoutFlag && items.some((item) => !item.bill.hasFlagItems)) {
    warnings.push("Fatura sem itens de bandeira. Cliente não apto até reimportar.");
  }

  const total = addMoney(generator, utilityAmount);
  lines.push({
    code: "total",
    label: "Total a pagar",
    block: "geradora",
    amount: total,
  });

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    lines,
    generatorAmount: generator,
    utilityAmount,
    total,
    inGrace: anyGrace,
    appliedDiscountPct: applied,
    attachUtilityBill: rule.attachUtilityBill,
    banner: unifyUtility ? BANNER : null,
    warnings,
    dueDate: due.dueDate,
    dueDateError: due.error,
    interestPct: rule.interestPct,
    fineType: rule.fineType,
    fineValue: rule.fineValue,
    unifyWithUtility: unifyUtility,
    unifyByCustomer: unifiesByCustomer(rule),
  };
}

export function payableLines(draft: ChargeDraft): ChargeLine[] {
  return draft.lines.filter((line) => !line.informational && line.code !== "total");
}

export function totalFromPayableLines(draft: ChargeDraft): string {
  return sumMoney(payableLines(draft).map((line) => line.amount));
}
