import Decimal from "decimal.js";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

/** Dinheiro em reais, meia para cima, duas casas. Decisão D-Q22. */
export function money(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function dec(value: Decimal.Value): Decimal {
  return new Decimal(value);
}

export function addMoney(a: string, b: string): string {
  return money(dec(a).plus(b));
}

export function subMoney(a: string, b: string): string {
  return money(dec(a).minus(b));
}

export function sumMoney(values: string[]): string {
  return values.reduce((acc, value) => addMoney(acc, value), "0.00");
}

/** kWh com duas casas, como nos exemplos da auditoria. */
export function kwh(value: Decimal.Value): number {
  return dec(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function formatBrl(value: Decimal.Value): string {
  const number = dec(value).toNumber();
  return number.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatKwhPt(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatNumberPt(value: Decimal.Value, digits = 2): string {
  return dec(value).toNumber().toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
