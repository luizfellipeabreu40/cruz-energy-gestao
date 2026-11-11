export type FineItem = { description: string; amount: number };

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
  street?: string | null;
  district?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  connectionType?: number | null;
  modality?: string | null;
  classification?: string | null;
  previousReadingDate?: string | null;
  currentReadingDate?: string | null;
  nextReadingDate?: string | null;
  issueDate?: string | null;
  fines?: number | null;
  interest?: number | null;
  fineItems?: FineItem[];
  gdParcelKwh?: number | null;
  gdParcelTariff?: number | null;
  gdParcelValue?: number | null;
  gdBenefitNet?: number | null;
  barCode?: string | null;
  pix?: string | null;
  generatorUnitNumber?: string | null;
  rateioPercent?: number | null;
  creditReceivedKwh?: number | null;
  generatorCycleKwh?: number | null;
  controversialValue?: number | null;
  taxes?: { icms?: number; pis?: number; cofins?: number; icmsRate?: number; pisRate?: number; cofinsRate?: number };
  hfp: {
    consumptionKwh: number | null;
    compensatedKwh: number | null;
    uncompensatedKwh: number | null;
    injectionKwh: number | null;
    fullTariff: number | null;
    compensationTariff?: number | null;
    sceeTariff?: number | null;
    injectionTariff?: number | null;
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

const NF3E_MARK = /CONSUMO SCEE|Tipo de fornecimento:/i;

/** Texto do PDF da Equatorial Goiás (NF3e) ou o lançamento rotulado. */
export function parseEquatorialText(text: string): ParsedBill {
  if (NF3E_MARK.test(text) && /equatorial/i.test(text)) return parseEquatorialNf3e(text);
  return parseLabeledEquatorial(text);
}

const MONTHS: Record<string, string> = {
  JAN: "01", FEV: "02", MAR: "03", ABR: "04", MAI: "05", JUN: "06",
  JUL: "07", AGO: "08", SET: "09", OUT: "10", NOV: "11", DEZ: "12",
};

function moneyTokens(chunk: string): number[] {
  return [...chunk.matchAll(/-?\d+,\d{2}/g)].map((match) => brNumber(match[0]));
}

function sliceItem(text: string, start: RegExp, end: RegExp): string {
  const found = start.exec(text);
  if (!found || found.index == null) return "";
  const from = found.index + found[0].length;
  const rest = text.slice(from);
  const stop = end.exec(rest);
  return stop ? rest.slice(0, stop.index) : rest.slice(0, 400);
}

function parseKwhItem(blob: string): { quantity: number | null; tariff: number | null; amount: number | null; secondaryRate: number | null } {
  const marker = blob.indexOf("kWh");
  const source = marker >= 0 ? blob.slice(marker) : blob;
  const head = source.match(/kWh(\d+,\d{6})(\d+,\d{2})([\s\S]*)$/);
  if (!head) return { quantity: null, tariff: null, amount: null, secondaryRate: null };
  const rest = head[3];
  const moneys = moneyTokens(rest);
  const secondary = rest.match(/(\d+,\d{6})/);
  return {
    quantity: brNumber(head[2]),
    tariff: brNumber(head[1]),
    amount: moneys.length ? moneys[moneys.length - 1] : null,
    secondaryRate: secondary ? brNumber(secondary[1]) : null,
  };
}

function lastMoney(blob: string): number | null {
  const tokens = moneyTokens(blob);
  return tokens.length ? tokens[tokens.length - 1] : null;
}

function parseTax(flat: string, label: string): { rate?: number; value?: number } {
  const found = flat.match(new RegExp(`${label}(\\d{1,2}(?:,\\d+)?)%([\\d.]+,\\d{2})([\\d.]+,\\d{2})`, "i"));
  if (found) return { rate: brNumber(found[1]), value: brNumber(found[3]) };
  const rateOnly = flat.match(new RegExp(`${label}(\\d{1,2}(?:,\\d+)?)%`, "i"));
  return rateOnly ? { rate: brNumber(rateOnly[1]) } : {};
}

function parseEquatorialNf3e(text: string): ParsedBill {
  const notes: string[] = [];
  const flat = text.replace(/\u00a0/g, " ").replace(/[^\S\n]+/g, " ");
  const document = flat.match(/CNPJ\/CPF:\s*([0-9.\-/]+)/i)?.[1] ?? null;
  const documentDigits = document?.replace(/\D/g, "") ?? "";
  const installation = [...flat.matchAll(/\d{1,3}(?:\.\d{3}){2,3}-\d{2}/g)]
    .map((match) => match[0].replace(/\D/g, ""))
    .find((digits) => digits !== documentDigits && digits.length >= 10) ?? null;
  const holder = flat.match(/([A-ZÀ-Ú][A-ZÀ-Ú .'-]{2,80})\s*\n\s*CNPJ\/CPF:/)?.[1]?.trim() ?? null;
  const zip = flat.match(/CEP:\s*(\d{5}-?\d{3})\s+([A-ZÀ-Ú ]+?)\s+(GO)(?:\s+BRASIL)?/i);
  const addressBlock = flat.match(/CNPJ\/CPF:[^\n]*\n([\s\S]*?)CEP:/i)?.[1] ?? "";
  const addressLines = addressBlock.split("\n").map((line) => line.trim()).filter(Boolean);
  const ref = flat.match(/\b(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\/(\d{4})\b/);
  const totalDue = flat.match(/R\$\*+([\d.]+,\d{2})(\d{2}\/\d{2}\/\d{4})/);
  const readingPair = flat.match(/(\d{2}\/\d{2}\/\d{4})(\d{2}\/\d{2}\/\d{4})/);
  const issue = flat.match(/DATA\s+DE\s+EMISS[AÃ]O:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1] ?? null;
  const nextGlued = flat.match(/(\d{2}\/\d{2}\/\d{4})\d{2}\b/);
  const supply = flat.match(/Tipo de fornecimento:\s*(MONOF[AÁ]SICO|BIF[AÁ]SICO|TRIF[AÁ]SICO)/i)?.[1] ?? null;
  const classification = flat.match(/Classifica[cç][aã]o:\s*([^\n]+)/i)?.[1]?.trim() ?? null;
  const modality = classification?.match(/\b([AB][1-4]|AS)\b/)?.[1] ?? null;

  const uncompensated = parseKwhItem(sliceItem(flat, /CONSUMO N[AÃ]O COMPENSADO/i, /CONSUMO SCEE|INJE[CÇ][AÃ]O SCEE|BENEF[IÍ]CIO TARIF[AÁ]RIO BRUTO|Tipo de fornecimento/i));
  const scee = parseKwhItem(sliceItem(flat, /CONSUMO SCEE/i, /INJE[CÇ][AÃ]O SCEE|BENEF[IÍ]CIO TARIF[AÁ]RIO BRUTO|PARC INJET|Tipo de fornecimento/i));
  const injected = parseKwhItem(sliceItem(flat, /INJE[CÇ][AÃ]O SCEE/i, /BENEF[IÍ]CIO TARIF[AÁ]RIO BRUTO|PARC INJET|ENERGIA COMP|Tipo de fornecimento/i));
  const parcel = parseKwhItem(sliceItem(flat, /PARC INJET/i, /ENERGIA COMP|CONTRIB|ITENS FINANCEIROS|Tipo de fornecimento/i));
  const lighting = lastMoney(sliceItem(flat, /CONTRIB\.?\s*ILUM/i, /ITENS FINANCEIROS|JUROS|MULTA|BENEF[IÍ]CIO TARIF[AÁ]RIO L[IÍ]QUIDO|Tipo de fornecimento/i));
  const fineItems: FineItem[] = [...flat.matchAll(/MULTA\s*-\s*(\d{2}\/\d{4})\.?([\s\S]{0,80})/gi)].map((match) => ({
    description: `Multa ${match[1]}`,
    amount: lastMoney(match[2].split(/JUROS|MULTA|VALOR CORRE|BENEF|Tipo de fornecimento|TOTAL/i)[0]) ?? 0,
  })).filter((item) => item.amount !== 0);
  const interestItems = [...flat.matchAll(/JUROS MORAT[OÓ]RIA\.?([\s\S]{0,40})/gi)].map((match) => lastMoney(match[1].split(/JUROS|MULTA|VALOR|BENEF|Tipo de fornecimento/i)[0]) ?? 0).filter((value) => value !== 0);
  const gdBenefit = lastMoney(sliceItem(flat, /BENEF[IÍ]CIO TARIF[AÁ]RIO L[IÍ]QUIDO/i, /Tipo de fornecimento|TOTAL/i));
  const balance = matchNumber(flat, /SALDO\s+KWH:\s*([\d.]+,\d{2})/i);
  const creditReceived = matchNumber(flat, /CR[EÉ]DITO\s+RECEBIDO\s+KWH\s*([\d.]+,\d{2})/i);
  const cycle = flat.match(/GERA[CÇ][AÃ]O\s+CICLO\s*\((\d{2})\/(\d{4})\)\s*KWH:\s*UC\s*(\d+)\s*:\s*([\d.]+,\d{2})/i);
  const rateio = flat.match(/CADASTRO\s+RATEIO\s+GERA[CÇ][AÃ]O:\s*UC\s*(\d+)\s*=\s*([\d,]+)\s*%/i);
  const icms = parseTax(flat, "ICMS");
  const cofins = parseTax(flat, "COFINS");
  const pis = parseTax(flat, "PIS/PASEP");
  const barCode = flat.match(/\d{5}\.\d{5}\s+\d{5}\.\d{6}\s+\d{5}\.\d{6}\s+\d\s+\d{14}/)?.[0] ?? null;
  const pix = flat.match(/000201[0-9A-Za-z.\-]+/)?.[0] ?? null;
  const controversialRaw = flat.match(/Valor controverso R\$\s*(\d+[.,]\d{2})/i)?.[1] ?? null;
  const controversial = controversialRaw == null ? null : controversialRaw.includes(",") ? brNumber(controversialRaw) : Number(controversialRaw);

  const uncompensatedKwh = uncompensated.quantity;
  const sceeKwh = scee.quantity;
  const compensatedKwh = injected.quantity;
  const consumption = [uncompensatedKwh, sceeKwh].every((value) => value == null)
    ? null
    : Math.round((((uncompensatedKwh ?? 0) + (sceeKwh ?? 0)) * 100)) / 100;
  const connection = supply?.toUpperCase().startsWith("MONO") ? 1 : supply?.toUpperCase().startsWith("BI") ? 2 : supply?.toUpperCase().startsWith("TRI") ? 3 : null;
  const fines = fineItems.reduce((acc, item) => acc + item.amount, 0);
  const interest = interestItems.reduce((acc, value) => acc + value, 0);

  if (!uncompensatedKwh && !sceeKwh) notes.push("Sem linhas de consumo kWh.");
  notes.push("Grupo B: só o posto único (HFP). HP, HR, HI, demanda e bandeira separada não vêm nesta fatura.");
  notes.push("INJEÇÃO SCEE é a energia compensada recebida da geradora, não a injeção própria da UC.");

  let confidence = 0;
  if (installation) confidence += 0.25;
  if (ref) confidence += 0.2;
  if (totalDue) confidence += 0.2;
  if (consumption != null) confidence += 0.2;
  if (totalDue?.[2]) confidence += 0.15;

  return {
    installationNumber: installation,
    clientNumber: null,
    referenceMonth: ref ? `${ref[2]}-${MONTHS[ref[1]]}-01` : null,
    dueDate: totalDue ? dateToIso(totalDue[2]) : null,
    accountValue: totalDue ? brNumber(totalDue[1]) : null,
    publicLighting: lighting,
    holder,
    document,
    utility: "equatorialgo",
    street: addressLines[0] ?? null,
    district: addressLines[1] ?? null,
    city: zip?.[2]?.trim() ?? null,
    state: "GO",
    zip: zip?.[1] ?? null,
    connectionType: connection,
    modality,
    classification,
    previousReadingDate: readingPair ? dateToIso(readingPair[1]) : null,
    currentReadingDate: readingPair ? dateToIso(readingPair[2]) : null,
    nextReadingDate: nextGlued && nextGlued[1] !== readingPair?.[1] && nextGlued[1] !== readingPair?.[2] ? dateToIso(nextGlued[1]) : null,
    issueDate: issue ? dateToIso(issue) : null,
    fines: fines || null,
    interest: interest || null,
    fineItems,
    gdParcelKwh: parcel.quantity,
    gdParcelTariff: parcel.tariff,
    gdParcelValue: parcel.amount,
    gdBenefitNet: gdBenefit,
    barCode,
    pix,
    generatorUnitNumber: rateio?.[1] ?? cycle?.[3] ?? null,
    rateioPercent: rateio ? brNumber(rateio[2]) : null,
    creditReceivedKwh: creditReceived,
    generatorCycleKwh: cycle ? brNumber(cycle[4]) : null,
    controversialValue: controversial,
    taxes: {
      icms: icms.value,
      cofins: cofins.value,
      pis: pis.value,
      icmsRate: icms.rate,
      cofinsRate: cofins.rate,
      pisRate: pis.rate,
    },
    hfp: {
      consumptionKwh: consumption,
      compensatedKwh,
      uncompensatedKwh,
      injectionKwh: null,
      fullTariff: uncompensated.tariff ?? scee.tariff,
      compensationTariff: injected.tariff,
      sceeTariff: scee.tariff,
      injectionTariff: injected.tariff,
      creditBalanceKwh: balance,
    },
    confidence,
    notes,
  };
}

/** Texto rotulado, usado no lançamento assistido e no XML. */
function parseLabeledEquatorial(text: string): ParsedBill {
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
