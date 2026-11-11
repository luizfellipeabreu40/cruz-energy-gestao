import { describe, expect, it } from "vitest";
import { calculateChargeGroup } from "@/domain/billing/calculate";
import { assessEligibility } from "@/domain/billing/eligibility";
import { previewFineInterest } from "@/domain/billing/interest";
import { assertDueDateNotInPast, computeDueDate } from "@/domain/billing/due-date";
import { resolveRule } from "@/domain/billing/precedence";
import { compensationTariffFromComponents } from "@/domain/billing/tariff";
import { CRUZ_BILLING_GROUPS, CRUZ_FIXED_TARIFF } from "@/domain/cruz-rules";
import type { BillInput, RuleInput, UcInput } from "@/domain/billing/types";
import { DEFAULT_CALC_OPTIONS } from "@/domain/billing/types";

function uc(partial: Partial<UcInput> = {}): UcInput {
  return {
    id: "uc-1",
    numeroInstalacao: "100200300",
    nome: "UC Alfa",
    discountPercentage: 15,
    discountInGracePct: null,
    compensationPercentage: 40,
    contractStart: "2024-01-01",
    graceMonths: 0,
    unidadeGeradora: false,
    ...partial,
  };
}

function bill(partial: Partial<BillInput> = {}): BillInput {
  return {
    accountValue: 186.22,
    publicLighting: 18.5,
    otherValues: 0,
    fines: 0,
    otherValuesSpe: 0,
    gd2DiscountValue: 28.4,
    pisCofinsOnCompensated: 0,
    compensatedValue: 90,
    dueDate: "2026-11-20",
    referenceMonth: "2026-10-01",
    generatorUnit: false,
    simultaneousKwh: 0,
    hasFlagItems: true,
    blocks: [
      {
        post: "hfp",
        consumptionKwh: 320,
        compensatedKwh: 450,
        uncompensatedKwh: 20,
        injectionKwh: 0,
        creditBalanceKwh: 80,
        fullTariff: 0.95,
      },
    ],
    ...partial,
  };
}

const cruz = CRUZ_BILLING_GROUPS[0];

describe("regras de cobrança", () => {
  it("calcula a tarifa de compensação do exemplo R06", () => {
    const value = compensationTariffFromComponents(1.09447089, 0.61927811, 0.59878);
    expect(Number(value).toFixed(8)).toBe("1.07397278");
  });

  it("aplica tarifa fixa, desconto da UC e GD II e soma a fatura na cobrança unificada", () => {
    const draft = calculateChargeGroup(cruz, [{ uc: uc(), bill: bill() }], { ...DEFAULT_CALC_OPTIONS, generatedOn: "2026-11-10" });
    const gross = (450 * CRUZ_FIXED_TARIFF).toFixed(2);
    expect(draft.lines.find((line) => line.code === "gen_energy")?.amount).toBe("528.10");
    expect(gross).toBe("528.10");
    expect(draft.lines.find((line) => line.code === "gen_discount")?.amount).toBe("-79.22");
    expect(draft.lines.find((line) => line.code === "gen_gd2")?.amount).toBe("-28.40");
    expect(draft.lines.find((line) => line.code === "gen_utility_bill")?.amount).toBe("186.22");
    expect(draft.total).toBe("606.70");
    expect(draft.banner).toBe("NÃO REALIZAR O PAGAMENTO DESTA FATURA");
    expect(draft.dueDate).toBe("2026-11-19");
  });

  it("não soma a fatura da concessionária quando o grupo é separado", () => {
    const separate = CRUZ_BILLING_GROUPS.find((group) => group.name === "Boleto separados")!;
    const draft = calculateChargeGroup(separate, [{ uc: uc(), bill: bill() }]);
    expect(draft.lines.some((line) => line.code === "gen_utility_bill")).toBe(false);
    expect(draft.utilityAmount).toBe("0.00");
    expect(draft.total).toBe("420.48");
    expect(draft.dueDate).toBe("2026-11-20");
  });

  it("anexa e vence 2 dias antes no grupo Boleto único anexo Equatorial", () => {
    const group = CRUZ_BILLING_GROUPS.find((item) => item.name === "Boleto único anexo Equatorial")!;
    const draft = calculateChargeGroup(group, [{ uc: uc(), bill: bill() }]);
    expect(group.attachUtilityBill).toBe(true);
    expect(draft.attachUtilityBill).toBe(true);
    expect(draft.dueDate).toBe("2026-11-18");
    expect(draft.total).toBe("606.70");
  });

  it("usa dia 5 do mês seguinte em Regras ABC e une as UCs sem a fatura da concessionária", () => {
    const group = CRUZ_BILLING_GROUPS.find((item) => item.name === "Regras ABC")!;
    const second = uc({ id: "uc-2", numeroInstalacao: "200" });
    const draft = calculateChargeGroup(group, [
      { uc: uc(), bill: bill() },
      { uc: second, bill: bill({ accountValue: 50, gd2DiscountValue: 10, blocks: [{ ...bill().blocks[0], compensatedKwh: 100 }] }) },
    ]);
    expect(draft.dueDate).toBe("2026-11-05");
    expect(draft.unifyByCustomer).toBe(true);
    expect(draft.lines.filter((line) => line.code === "gen_utility_bill")).toHaveLength(0);
    expect(draft.lines.filter((line) => line.code === "gen_energy")).toHaveLength(2);
  });

  it("vence 1 dia após a geração no grupo de vencimento posterior", () => {
    const group = CRUZ_BILLING_GROUPS.find((item) => item.name === "Boleto separados - Vencimento Posterior")!;
    const draft = calculateChargeGroup(group, [{ uc: uc(), bill: bill() }], { ...DEFAULT_CALC_OPTIONS, generatedOn: "2026-11-10" });
    expect(draft.dueDate).toBe("2026-11-11");
  });

  it("R05 desconta sobre consumo, iluminação, multas e outros", () => {
    const rule: RuleInput = {
      ...cruz,
      id: "r05",
      name: "Total da fatura",
      fixedTariffEnabled: false,
      gd2Discount: false,
      billOnTotalInvoiceValue: true,
      billingKind: "separate",
    };
    const draft = calculateChargeGroup(rule, [
      {
        uc: uc({ discountPercentage: 10 }),
        bill: bill({
          publicLighting: 10,
          fines: 5,
          otherValues: 2,
          blocks: [{ ...bill().blocks[0], consumptionKwh: 100, fullTariff: 1 }],
        }),
      },
    ]);
    expect(draft.total).toBe("105.30");
  });

  it("R09 multiplica a tarifa específica pelo compensado, sem desconto extra", () => {
    const rule: RuleInput = {
      ...cruz,
      specificTariffEnabled: true,
      specificTariffValue: 0.8,
      fixedTariffEnabled: false,
      gd2Discount: false,
      billingKind: "separate",
    };
    const draft = calculateChargeGroup(rule, [{ uc: uc({ discountPercentage: 20 }), bill: bill() }]);
    expect(draft.lines.find((line) => line.code === "gen_energy")?.amount).toBe("360.00");
    expect(draft.lines.some((line) => line.code === "gen_discount")).toBe(false);
    expect(draft.total).toBe("360.00");
  });

  it("R10 sem itens de bandeira deixa o aviso de não apto", () => {
    const rule: RuleInput = { ...cruz, tariffWithoutFlag: true, fixedTariffEnabled: false, billingKind: "separate" };
    const draft = calculateChargeGroup(rule, [{ uc: uc(), bill: bill({ hasFlagItems: false }) }]);
    expect(draft.warnings.join(" ")).toMatch(/bandeira/i);
  });

  it("na carência sem compensação o boleto é o valor da fatura", () => {
    const rule: RuleInput = { ...cruz, noDiscountDuringGrace: true, billingKind: "separate" };
    const draft = calculateChargeGroup(rule, [
      {
        uc: uc({ contractStart: "2026-09-01", graceMonths: 3, discountInGracePct: 25, discountPercentage: 15 }),
        bill: bill({
          referenceMonth: "2026-10-01",
          accountValue: 210.4,
          blocks: [{ ...bill().blocks[0], compensatedKwh: 0 }],
        }),
      },
    ]);
    expect(draft.inGrace).toBe(true);
    expect(draft.total).toBe("210.40");
  });

  it("dentro da carência com compensação usa o percentual de desconto da carência", () => {
    const draft = calculateChargeGroup(cruz, [
      {
        uc: uc({ contractStart: "2026-09-01", graceMonths: 3, discountInGracePct: 25, discountPercentage: 15 }),
        bill: bill({ referenceMonth: "2026-10-01" }),
      },
    ]);
    expect(draft.appliedDiscountPct).toBe(25);
    expect(draft.lines.find((line) => line.code === "gen_discount")?.amount).toBe("-132.03");
  });

  it("regra da unidade geradora inclui o consumo simultâneo", () => {
    const rule: RuleInput = { ...cruz, billingKind: "separate", gd2Discount: false };
    const draft = calculateChargeGroup(rule, [
      {
        uc: uc({ unidadeGeradora: true, discountPercentage: 20 }),
        bill: bill({
          generatorUnit: true,
          simultaneousKwh: 50,
          gd2DiscountValue: 0,
          blocks: [{ ...bill().blocks[0], compensatedKwh: 100, fullTariff: 1 }],
        }),
      },
    ]);
    expect(draft.lines.find((line) => line.code === "gen_energy")?.quantity).toBe("150");
    expect(draft.lines.find((line) => line.code === "gen_energy")?.amount).toBe("176.03");
  });

  it("Outros valores SPE reduzem o total", () => {
    const rule: RuleInput = { ...cruz, billingKind: "separate", gd2Discount: false };
    const base = calculateChargeGroup(rule, [{ uc: uc(), bill: bill({ gd2DiscountValue: 0 }) }]);
    const withSpe = calculateChargeGroup(rule, [{ uc: uc(), bill: bill({ gd2DiscountValue: 0, otherValuesSpe: -100 }) }]);
    expect(Number(withSpe.total)).toBeCloseTo(Number(base.total) - 100, 2);
  });

  it("multa da usina prevalece sobre a da conta", () => {
    const plantRule: RuleInput = { ...cruz, fineValue: 2 };
    const accountRule: RuleInput = { ...cruz, id: "conta", fineValue: 1 };
    const chosen = resolveRule({ segment: null, plant: plantRule, account: accountRule });
    expect(chosen.rule?.fineValue).toBe(2);
    expect(chosen.source).toBe("usina");
  });

  it("segmento vence a regra da usina", () => {
    const segment = { id: "seg", name: "Boleto separados" };
    const plant = { id: "plant", name: "Boleto único" };
    const chosen = resolveRule({ segment, plant, account: { id: "org", name: "Padrão" } });
    expect(chosen.rule?.name).toBe("Boleto separados");
    expect(chosen.source).toBe("segmento");
  });

  it("recusa vencimento anterior a hoje", () => {
    expect(assertDueDateNotInPast("2026-11-01", "2026-11-11")).toMatch(/anterior/);
    expect(assertDueDateNotInPast("2026-11-11", "2026-11-11")).toBeNull();
  });

  it("prévia de juros é pró-rata de 30 dias e a multa percentual é única", () => {
    const preview = previewFineInterest({
      amount: "1000.00",
      interestPct: 1,
      fineType: "percent",
      fineValue: 2,
      dueDate: "2026-11-01",
      asOf: "2026-11-16",
    });
    expect(preview.days).toBe(15);
    expect(preview.fine).toBe("20.00");
    expect(preview.interest).toBe("5.00");
  });

  it("dia fixo 5 cai em 5 do mês seguinte", () => {
    const due = computeDueDate(
      { ...cruz, dueDateType: "fixed_day", dueDays: 5 },
      "2026-11-20",
      "2026-10-01",
    );
    expect(due.dueDate).toBe("2026-11-05");
  });
});

describe("elegibilidade", () => {
  const ready = {
    customer: { name: "Maria", email: "maria@demo.local", document: "39053344705", phone: "62999990000" },
    uc: uc(),
    bill: bill(),
    alreadyBilled: false,
    rule: cruz,
    gatewayReady: true,
    kind: "cobranca" as const,
    total: "100.00",
  };

  it("lista pendências quando falta CPF", () => {
    const result = assessEligibility({ ...ready, customer: { ...ready.customer, document: "" } });
    expect(result.status).toBe("nao_apto");
    expect(result.reasons.map((reason) => reason.label)).toContain("Cliente sem CPF/CNPJ");
  });

  it("marca já cobrado e não trata como apto", () => {
    const result = assessEligibility({ ...ready, alreadyBilled: true });
    expect(result.status).toBe("ja_cobrado");
  });

  it("exige integração só na cobrança, não no demonstrativo", () => {
    expect(assessEligibility({ ...ready, gatewayReady: false }).status).toBe("nao_apto");
    expect(assessEligibility({ ...ready, gatewayReady: false, kind: "demonstrativo" }).status).toBe("apto");
  });

  it("R10 sem bandeira fica não apto", () => {
    const result = assessEligibility({
      ...ready,
      rule: { ...cruz, tariffWithoutFlag: true },
      bill: bill({ hasFlagItems: false }),
    });
    expect(result.reasons.some((reason) => reason.code === "FLAG_ITEMS_MISSING")).toBe(true);
  });
});
