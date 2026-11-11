export function brl(value: string | number | null | undefined) {
  const number = Number(value ?? 0);
  return number.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function kwhLabel(value: string | number | null | undefined) {
  return `${Number(value ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kWh`;
}

export function dateBr(value: string | Date | null | undefined) {
  if (!value) return "—";
  const iso = typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
  const [year, month, day] = iso.split("-");
  if (!day) return iso;
  return `${day}/${month}/${year}`;
}

export function monthBr(value: string | null | undefined) {
  if (!value) return "—";
  const [year, month] = value.slice(0, 7).split("-");
  const names = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${names[Number(month) - 1]}/${year}`;
}
