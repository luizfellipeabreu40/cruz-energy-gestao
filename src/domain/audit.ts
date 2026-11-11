import { formatKwhPt, kwh } from "./money";

export type AuditResult = { ok: boolean; messages: string[] };

export function balanceVariation(input: {
  creditReceived: number;
  uncompensated: number;
  consumption: number;
  injection: number;
}): number {
  return kwh(input.creditReceived + input.uncompensated - Math.abs(input.consumption - input.injection));
}

export function expectedCreditBalance(previous: number, variation: number): number {
  return kwh(previous + variation);
}

export function creditReceivedFromRateio(generatorSurplusKwh: number, percentage: number): number {
  return kwh((generatorSurplusKwh * percentage) / 100);
}

/** D-Q16: tolerância padrão 0,01 kWh, configurável. */
export function auditCreditBalance(input: {
  previousBalance: number;
  creditReceived: number;
  uncompensated: number;
  consumption: number;
  injection: number;
  actualBalance: number;
  tolerance?: number;
}): { ok: boolean; expected: number; message?: string } {
  const tolerance = input.tolerance ?? 0.01;
  const variation = balanceVariation(input);
  const expected = expectedCreditBalance(input.previousBalance, variation);
  if (Math.abs(expected - input.actualBalance) > tolerance) {
    return {
      ok: false,
      expected,
      message: `Saldo crédito esperado ${formatKwhPt(expected)} kWh, mas fatura apresenta ${formatKwhPt(input.actualBalance)} kWh`,
    };
  }
  return { ok: true, expected };
}

export function auditConsumption(input: {
  consumption: number;
  compensated: number;
  uncompensated: number;
  tolerance?: number;
}): { ok: boolean; message?: string } {
  const tolerance = input.tolerance ?? 0.01;
  if (Math.abs(input.consumption - (input.compensated + input.uncompensated)) > tolerance) {
    return { ok: false, message: "Consumo diferente da soma do compensado e não compensado" };
  }
  return { ok: true };
}

export function auditDemand(input: { billed?: number | null; contracted?: number | null }): { ok: boolean; message?: string } {
  if (input.billed == null || input.contracted == null) return { ok: true };
  if (input.billed > input.contracted) {
    return { ok: false, message: "Demanda HFP faturada maior que contratada" };
  }
  return { ok: true };
}

export function auditBill(input: {
  previousBalance: number;
  creditReceived: number;
  uncompensated: number;
  consumption: number;
  compensated: number;
  injection: number;
  actualBalance: number;
  billedDemand?: number | null;
  contractedDemand?: number | null;
  tolerance?: number;
}): AuditResult {
  const messages: string[] = [];
  const balance = auditCreditBalance({ ...input, tolerance: input.tolerance });
  if (!balance.ok && balance.message) messages.push(balance.message);
  const consumption = auditConsumption({
    consumption: input.consumption,
    compensated: input.compensated,
    uncompensated: input.uncompensated,
    tolerance: input.tolerance,
  });
  if (!consumption.ok && consumption.message) messages.push(consumption.message);
  const demand = auditDemand({ billed: input.billedDemand, contracted: input.contractedDemand });
  if (!demand.ok && demand.message) messages.push(demand.message);
  return { ok: messages.length === 0, messages };
}
