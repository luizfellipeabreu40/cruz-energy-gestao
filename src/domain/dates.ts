export type Ymd = { y: number; m: number; d: number };

export function parseISODate(iso: string): Ymd {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) throw new Error(`Data inválida: ${iso}`);
  return { y, m, d };
}

export function formatISODate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function toUtc(iso: string): Date {
  const { y, m, d } = parseISODate(iso);
  return new Date(Date.UTC(y, m - 1, d));
}

export function fromUtc(date: Date): string {
  return formatISODate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function addDays(iso: string, days: number): string {
  const date = toUtc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

export function addMonths(iso: string, months: number): string {
  const { y, m, d } = parseISODate(iso);
  const anchor = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0)).getUTCDate();
  return formatISODate(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, Math.min(d, last));
}

export function startOfMonth(iso: string): string {
  const { y, m } = parseISODate(iso.length === 7 ? `${iso}-01` : iso);
  return formatISODate(y, m, 1);
}

export function daysBetween(from: string, to: string): number {
  const ms = toUtc(to).getTime() - toUtc(from).getTime();
  return Math.round(ms / 86_400_000);
}

export function monthKey(iso: string): string {
  return startOfMonth(iso).slice(0, 7);
}

export function compareDate(a: string, b: string): number {
  return a.slice(0, 10).localeCompare(b.slice(0, 10));
}

/** Carência: N meses a partir do mês de início do contrato, inclusive. */
export function isWithinGrace(contractStart: string | null, graceMonths: number, referenceMonth: string): boolean {
  if (!contractStart || graceMonths <= 0) return false;
  const start = startOfMonth(contractStart);
  const ref = startOfMonth(referenceMonth);
  const end = addMonths(start, graceMonths);
  return ref >= start && ref < end;
}
