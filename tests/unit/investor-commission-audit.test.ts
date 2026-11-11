import { describe, expect, it } from "vitest";
import { auditBill, auditCreditBalance, creditReceivedFromRateio } from "@/domain/audit";
import { calculateCommission, shouldReverseCommission } from "@/domain/commission";
import { CRUZ_COMMISSION, CRUZ_INVESTOR_GROUPS } from "@/domain/cruz-rules";
import { calculateInvestor } from "@/domain/investor";
import { allocateByPriority, duplicatePriorities, rateioAvailability, rateioDecision } from "@/domain/rateio";
import { calculateSavings, equivalences, generatorConsumptionTotal, simultaneousKwh } from "@/domain/savings";
import { evaluateFormula } from "@/domain/formula";
import { planAutomation } from "@/domain/automation";
import { derivePlantStatus, nextCredentialStatus, performanceRatio, shouldRaisePrAlert } from "@/domain/plant";
import { chargeDisplayStatus, ucBillingStatus } from "@/domain/uc-status";
import { parseBillXml, parseEquatorialText } from "@/domain/parse-bill";
import { applyCommercialPolicy } from "@/domain/commercial";
import { renderTemplate } from "@/domain/templates";
import { isWithinGrace } from "@/domain/dates";

describe("investidor", () => {
  it("percentual com dedução da fatura da geradora", () => {
    const result = calculateInvestor({
      type: "revenue_percentage",
      value: 90,
      deductGeneratorBill: true,
      onlyRealizedRevenue: true,
      generatorBillValue: 1125.35,
      injectedKwh: 0,
      generatorCompensatedKwh: 0,
      beneficiaryCompensatedKwh: 0,
      paidChargesTotal: 2944.58,
      billedChargesTotal: 0,
      missingBills: false,
    });
    expect(result.amount).toBe("1524.77");
  });

  it("kWh injetado com dedução", () => {
    const result = calculateInvestor({
      type: "fixed_per_kwh_injected",
      value: 1.5,
      deductGeneratorBill: true,
      onlyRealizedRevenue: true,
      generatorBillValue: 24.1,
      injectedKwh: 9098,
      generatorCompensatedKwh: 70,
      beneficiaryCompensatedKwh: 0,
      paidChargesTotal: 0,
      billedChargesTotal: 0,
      missingBills: false,
    });
    expect(result.amount).toBe("13517.90");
  });

  it("Liel usa compensado vezes 0,4698 e deduz a fatura da geradora", () => {
    const liel = CRUZ_INVESTOR_GROUPS[1];
    const result = calculateInvestor({
      type: liel.type,
      value: liel.value,
      deductGeneratorBill: liel.deductGeneratorBill,
      onlyRealizedRevenue: true,
      generatorBillValue: 100,
      injectedKwh: 0,
      generatorCompensatedKwh: 0,
      beneficiaryCompensatedKwh: 1000,
      paidChargesTotal: 0,
      billedChargesTotal: 0,
      missingBills: false,
    });
    expect(result.amount).toBe("369.80");
  });

  it("falta de fatura avisa e, no modo bloqueio, impede o valor", () => {
    const warned = calculateInvestor({
      type: "fixed_per_kwh_compensated",
      value: 0.5,
      deductGeneratorBill: false,
      onlyRealizedRevenue: true,
      generatorBillValue: 0,
      injectedKwh: 0,
      generatorCompensatedKwh: 0,
      beneficiaryCompensatedKwh: 10,
      paidChargesTotal: 0,
      billedChargesTotal: 0,
      missingBills: true,
    });
    expect(warned.incomplete).toBe(true);
    expect(warned.blocked).toBe(false);
    const blocked = calculateInvestor({ ...warned, missingBills: true, missingBillsMode: "block", type: "fixed_per_kwh_compensated", value: 0.5, deductGeneratorBill: false, onlyRealizedRevenue: true, generatorBillValue: 0, injectedKwh: 0, generatorCompensatedKwh: 0, beneficiaryCompensatedKwh: 10, paidChargesTotal: 0, billedChargesTotal: 0 });
    expect(blocked.blocked).toBe(true);
  });

  it("lançamento de despesa reduz o valor a pagar", () => {
    const result = calculateInvestor({
      type: "revenue_percentage",
      value: 100,
      deductGeneratorBill: false,
      onlyRealizedRevenue: true,
      generatorBillValue: 0,
      injectedKwh: 0,
      generatorCompensatedKwh: 0,
      beneficiaryCompensatedKwh: 0,
      paidChargesTotal: 500,
      billedChargesTotal: 500,
      missingBills: false,
      entries: [{ kind: "despesa", value: 40 }],
    });
    expect(result.amount).toBe("460.00");
  });
});

describe("comissão", () => {
  it("recorrente de 3% sobre 1000", () => {
    const result = calculateCommission({
      rule: { firstType: "fixed", firstValue: 10, recurringType: "percent", recurringValue: 3 },
      isFirstPaidCharge: false,
      chargeAmount: 1000,
      hasSeller: true,
    });
    expect(result.amount).toBe("30.00");
  });

  it("Comissão Liel: primeira não se aplica e a recorrente é 5%", () => {
    const first = calculateCommission({
      rule: CRUZ_COMMISSION,
      isFirstPaidCharge: true,
      chargeAmount: 1000,
      hasSeller: true,
    });
    const next = calculateCommission({
      rule: CRUZ_COMMISSION,
      isFirstPaidCharge: false,
      chargeAmount: 1000,
      hasSeller: true,
    });
    expect(first.applicable).toBe(false);
    expect(next.amount).toBe("50.00");
  });

  it("estorna comissão cancelada", () => {
    expect(shouldReverseCommission("canceled")).toBe(true);
    expect(shouldReverseCommission("paid")).toBe(false);
  });
});

describe("auditoria e rateio", () => {
  it("reproduz o saldo esperado 546,95 quando o percentual cadastrado é 15%", () => {
    const credit = creditReceivedFromRateio(3569, 15);
    expect(credit).toBe(535.35);
    const audit = auditCreditBalance({
      previousBalance: 194.68,
      creditReceived: credit,
      uncompensated: 21.92,
      consumption: 205,
      injection: 0,
      actualBalance: 439.88,
    });
    expect(audit.ok).toBe(false);
    expect(audit.expected).toBe(546.95);
    expect(audit.message).toBe("Saldo crédito esperado 546,95 kWh, mas fatura apresenta 439,88 kWh");
  });

  it("aceita o exemplo consistente de agosto com 12%", () => {
    const credit = creditReceivedFromRateio(3569, 12);
    expect(credit).toBe(428.28);
    const audit = auditBill({
      previousBalance: 194.68,
      creditReceived: credit,
      uncompensated: 21.92,
      consumption: 205,
      compensated: 183.08,
      injection: 0,
      actualBalance: 439.88,
    });
    expect(audit.ok).toBe(true);
  });

  it("sinaliza consumo diferente da soma e demanda acima da contratada", () => {
    const audit = auditBill({
      previousBalance: 0,
      creditReceived: 0,
      uncompensated: 10,
      consumption: 100,
      compensated: 80,
      injection: 0,
      actualBalance: 0,
      billedDemand: 50,
      contractedDemand: 40,
    });
    expect(audit.messages).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/Consumo diferente/),
        expect.stringMatching(/Demanda HFP/),
      ]),
    );
  });

  it("alerta rateio acima de 100% e pode bloquear", () => {
    expect(rateioAvailability([90, 20]).exceeds).toBe(true);
    expect(rateioDecision([90, 20], "warn").ok).toBe(true);
    expect(rateioDecision([90, 20], "block").ok).toBe(false);
  });

  it("recusa prioridade duplicada e aloca o excedente em ordem", () => {
    expect(duplicatePriorities([1, 2, 1])).toEqual([1]);
    const allocation = allocateByPriority(100, [
      { id: "a", priority: 1, consumptionKwh: 60 },
      { id: "b", priority: 2, consumptionKwh: 80 },
    ]);
    expect(allocation).toEqual([
      { id: "a", kwh: 60 },
      { id: "b", kwh: 40 },
    ]);
  });
});

describe("economia, fórmula, automação e usina", () => {
  it("economia simultânea do exemplo da ajuda", () => {
    expect(simultaneousKwh(10143, 9840)).toBe(303);
    expect(generatorConsumptionTotal(280, 303)).toBe(583);
    const savings = calculateSavings({
      simultaneousKwh: 303,
      fullTariff: 1,
      posts: [{ compensatedKwh: 10, compensationTariff: 0.8 }],
    });
    expect(savings.simultaneousValue).toBe("303.00");
    expect(savings.compensatedValue).toBe("8.00");
    expect(savings.total).toBe("311.00");
    expect(equivalences(1000).kgCo2).toBe(75);
  });

  it("fórmula vazia fica nula e a configurada calcula", () => {
    expect(evaluateFormula("  ", { avg_consumption: 10 })).toBeNull();
    expect(evaluateFormula("avg_consumption * 12 * tariff * discount / 100", { avg_consumption: 100, tariff: 1, discount: 15 })).toBe(180);
    expect(evaluateFormula("round(min(a, b))", { a: 1.2, b: 3 })).toBe(1);
  });

  it("lembrete espera, confere pendência e envia e-mail", () => {
    const waiting = planAutomation(
      [
        { kind: "atraso", days: 3 },
        { kind: "condicao", field: "cobranca.status", op: "eq", value: "pending" },
        { kind: "acao", action: "enviar_email", config: { templateKey: "envio-cobranca" } },
      ],
      { "cobranca.status": "pending" },
    );
    expect(waiting.status).toBe("waiting");
    if (waiting.status !== "waiting") return;
    const resumed = planAutomation(
      [
        { kind: "atraso", days: 3 },
        { kind: "condicao", field: "cobranca.status", op: "eq", value: "pending" },
        { kind: "acao", action: "enviar_email", config: {} },
      ],
      { "cobranca.status": "pending" },
      waiting.resumeStep,
    );
    expect(resumed.status).toBe("done");
    if (resumed.status === "done") expect(resumed.actions[0].type).toBe("enviar_email");
    const skipped = planAutomation(
      [
        { kind: "condicao", field: "cobranca.status", op: "eq", value: "pending" },
        { kind: "acao", action: "enviar_email" },
      ],
      { "cobranca.status": "paid" },
    );
    expect(skipped.status).toBe("skipped");
  });

  it("status da usina, PR e credencial", () => {
    expect(derivePlantStatus({ hasCredential: false, devices: [] })).toBe("aguardando_integracao");
    expect(derivePlantStatus({ hasCredential: true, credentialStatus: "ativa", devices: [{ status: "online" }, { status: "offline" }] })).toBe("parcialmente_offline");
    expect(derivePlantStatus({ hasCredential: true, devices: [{ status: "alarme" }, { status: "online" }] })).toBe("alarme");
    expect(performanceRatio(80, 100)).toBe(80);
    expect(shouldRaisePrAlert(70, { belowPct: 80, alertZero: true })).toMatch(/menor/);
    expect(nextCredentialStatus(5)).toBe("erro");
    expect(nextCredentialStatus(4)).toBe("ativa");
  });

  it("status de faturamento da UC e rótulo da cobrança", () => {
    expect(ucBillingStatus([{ status: "overdue", month: "2026-10" }], "2026-10", true)).toBe("vencido");
    expect(ucBillingStatus([], "2026-10", true)).toBe("nao_emitida");
    expect(ucBillingStatus([], "2026-10", false)).toBe("sem_faturamento");
    expect(chargeDisplayStatus("pending_payment")).toBe("Pendente");
    expect(chargeDisplayStatus("received_in_cash")).toBe("Pago");
  });

  it("lê texto e XML de fatura e aplica política comercial", () => {
    const parsed = parseEquatorialText(`EQUATORIAL GOIÁS
UC: 1234567890
Mês de referência: 10/2026
Vencimento: 20/11/2026
Total a pagar: R$ 186,22
Iluminação pública: R$ 18,50
Consumo HFP: 320 kWh
Compensado HFP: 280 kWh`);
    expect(parsed.installationNumber).toBe("1234567890");
    expect(parsed.referenceMonth).toBe("2026-10-01");
    expect(parsed.accountValue).toBe(186.22);
    expect(parsed.hfp.compensatedKwh).toBe(280);
    expect(parsed.confidence).toBeGreaterThan(0.5);
    const xml = parseBillXml("<fatura><numeroInstalacao>999</numeroInstalacao><mesReferencia>2026-10-01</mesReferencia><valor>10,50</valor><consumo>5</consumo></fatura>");
    expect(xml?.installationNumber).toBe("999");
    expect(applyCommercialPolicy({
      pricingType: "formula",
      base: "avg_consumption",
      op: "mul",
      operand: 0.9,
      context: { policyDiscount: 0, avgConsumption: 100, fullTariff: 1, compensationTariff: 0.8 },
    })).toBe(90);
  });

  it("renderiza variável do boleto e reconhece carência", () => {
    expect(renderTemplate("Olá {{name}} {{Billing_link}}", { name: "Maria", Billing_link: "https://boleto" })).toBe("Olá Maria https://boleto");
    expect(isWithinGrace("2026-09-01", 3, "2026-10-01")).toBe(true);
    expect(isWithinGrace("2026-09-01", 3, "2026-12-01")).toBe(false);
  });
});
