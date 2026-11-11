export type ParsedBill = {
  installationNumber: string | null;
  clientNumber: string | null;
  referenceMonth: string | null;
  dueDate: string | null;
  accountValue: number | null;
  publicLighting: number | null;
  holder: string | null;
  document: string | null;
  utility: string | null;
  hfp: {
    consumptionKwh: number | null;
    compensatedKwh: number | null;
    uncompensatedKwh: number | null;
    injectionKwh: number | null;
    fullTariff: number | null;
    creditBalanceKwh: number | null;
  };
  confidence: number;
  notes: string[];
};

function brNumber(raw: string): number {
  const clean = raw.replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  return Number(clean);
}

function matchNumber(text: string, pattern: RegExp): number | null {
  const found = text.match(pattern);
  if (!found?.[1]) return null;
  const value = brNumber(found[1]);
  return Number.isFinite(value) ? value : null;
}

function monthToIso(raw: string): string | null {
  const match = raw.match(/(\d{2})\/(\d{4})/);
  if (!match) return null;
  return `${match[2]}-${match[1]}-01`;
}

function dateToIso(raw: string): string | null {
  const match = raw.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/** Leitura heurística de texto de fatura da Equatorial. Sem PDF de exemplo (Q-15), o extrator cobre este layout e o formulário manual completa o resto. */
export function parseEquatorialText(text: string): ParsedBill {
  const notes: string[] = [];
  const installation = text.match(/(?:UC|Instala[cç][aã]o|N[ºo]\s*(?:da\s*)?UC)\s*[:\-]?\s*([0-9.\-]{6,20})/i)?.[1]?.replace(/\D/g, "") ?? null;
  const clientNumber = text.match(/(?:N[ºo]\s*do\s*cliente|Cliente)\s*[:\-]?\s*([0-9.\-]{4,20})/i)?.[1]?.replace(/\D/g, "") ?? null;
  const refRaw = text.match(/(?:M[eê]s de refer[eê]ncia|Refer[eê]ncia)\s*[:\-]?\s*(\d{2}\/\d{4})/i)?.[1];
  const dueRaw = text.match(/Vencimento\s*[:\-]?\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1];
  const account = matchNumber(text, /Total a pagar\s*[:\-]?\s*R?\$?\s*([0-9.\s]+,\d{2})/i);
  const lighting = matchNumber(text, /Ilumina[cç][aã]o p[uú]blica\s*[:\-]?\s*R?\$?\s*([0-9.\s]+,\d{2})/i);
  const consumption = matchNumber(text, /Consumo(?:\s*HFP)?\s*[:\-]?\s*([0-9.]+(?:,\d+)?)\s*kWh/i);
  const compensated = matchNumber(text, /(?:Energia\s*)?compensad[ao](?:\s*HFP)?\s*[:\-]?\s*([0-9.]+(?:,\d+)?)\s*kWh/i);
  const injection = matchNumber(text, /Inje[cç][aã]o(?:\s*HFP)?\s*[:\-]?\s*([0-9.]+(?:,\d+)?)\s*kWh/i);
  const balance = matchNumber(text, /Saldo de cr[eé]dito\s*[:\-]?\s*([0-9.]+(?:,\d+)?)\s*kWh/i);
  const tariff = matchNumber(text, /Tarifa(?:\s*HFP)?\s*[:\-]?\s*([0-9.]+(?:,\d+)?)/i);
  const holder = text.match(/(?:Titular|Cliente)\s*[:\-]\s*([A-Za-zÀ-ú ]{3,80})/)?.[1]?.trim() ?? null;
  const document = text.match(/(?:CPF|CNPJ)\s*[:\-]?\s*([0-9.\-\/]{11,18})/i)?.[1] ?? null;
  const utility = /equatorial/i.test(text) ? "equatorialgo" : null;
  let confidence = 0;
  if (installation) confidence += 0.3;
  if (refRaw) confidence += 0.2;
  if (account != null) confidence += 0.2;
  if (consumption != null) confidence += 0.15;
  if (dueRaw) confidence += 0.15;
  if (confidence < 0.5) notes.push("Texto fora do modelo suportado. Complete os dados manualmente.");
  const uncompensated =
    consumption != null && compensated != null ? Math.round((consumption - compensated) * 100) / 100 : null;
  return {
    installationNumber: installation,
    clientNumber,
    referenceMonth: refRaw ? monthToIso(refRaw) : null,
    dueDate: dueRaw ? dateToIso(dueRaw) : null,
    accountValue: account,
    publicLighting: lighting,
    holder,
    document,
    utility,
    hfp: {
      consumptionKwh: consumption,
      compensatedKwh: compensated,
      uncompensatedKwh: uncompensated,
      injectionKwh: injection,
      fullTariff: tariff,
      creditBalanceKwh: balance,
    },
    confidence,
    notes,
  };
}

export function parseBillXml(xml: string): ParsedBill | null {
  const read = (tag: string) => xml.match(new RegExp(`<${tag}>([^<]+)</${tag}>`, "i"))?.[1]?.trim() ?? null;
  const installation = (read("numeroInstalacao") ?? read("instalacao"))?.replace(/\D/g, "") ?? null;
  if (!installation && !read("mesReferencia")) return null;
  const ref = read("mesReferencia");
  const due = read("vencimento");
  const text = [
    installation ? `UC: ${installation.padStart(6, "0")}` : "",
    ref ? `Mês de referência: ${ref.replace(/^(\d{4})-(\d{2}).*/, "$2/$1")}` : "",
    due ? `Vencimento: ${due.replace(/^(\d{4})-(\d{2})-(\d{2}).*/, "$3/$2/$1")}` : "",
    read("valor") ? `Total a pagar: R$ ${read("valor")!.replace(".", ",")}` : "",
    read("consumo") ? `Consumo HFP: ${read("consumo")} kWh` : "",
    read("compensado") ? `Compensado HFP: ${read("compensado")} kWh` : "",
    "EQUATORIAL",
  ].join("\n");
  const parsed = parseEquatorialText(text);
  return { ...parsed, installationNumber: installation ?? parsed.installationNumber };
}
