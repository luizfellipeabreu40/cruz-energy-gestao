import { plantMarkers } from "@/domain/city-centers";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

export const IMPORT_FILES = ["usinas", "unidades", "clientes", "cobrancas", "faturas", "negocios", "atividades", "integracoes"] as const;

export function externalUuid(entity: string, externalId: string): string {
  const hash = createHash("sha1").update(`cruz-energy:${entity}:${externalId}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readArray(dir: string, name: string): Record<string, unknown>[] {
  const file = path.join(dir, `${name}.json`);
  if (!existsSync(file)) return [];
  const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
  if (!Array.isArray(parsed)) throw new Error(`${name}.json precisa ser um array`);
  return parsed as Record<string, unknown>[];
}

function text(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value == null || value === "") return null;
  return String(value);
}

function num(row: Record<string, unknown>, key: string, fallback = "0"): string {
  const value = row[key];
  if (value == null || value === "") return fallback;
  return String(value);
}

export function loadImportFolder(dir: string) {
  const bundle = Object.fromEntries(IMPORT_FILES.map((name) => [name, readArray(dir, name)])) as Record<(typeof IMPORT_FILES)[number], Record<string, unknown>[]>;
  for (const name of IMPORT_FILES) {
    for (const row of bundle[name]) {
      if (!text(row, "id")) throw new Error(`${name}.json tem um item sem id`);
    }
  }
  return bundle;
}

export function resolveImport(dir: string, organizationId: string) {
  const bundle = loadImportFolder(dir);
  const id = (entity: string, externalId: string | null) => (externalId ? externalUuid(entity, externalId) : null);
  const integracoes = bundle.integracoes.map((row) => ({
    id: id("integracao", text(row, "id"))!,
    organizationId,
    portalCode: text(row, "portalCode") || "solplanet",
    label: text(row, "label") || text(row, "id")!,
    status: text(row, "status") || "ativa",
    accountType: text(row, "accountType"),
  }));
  const cityPlaced = new Map(plantMarkers(bundle.usinas.map((row) => ({
    id: text(row, "id") || "",
    name: text(row, "name") || "Usina",
    city: text(row, "city"),
    latitude: text(row, "latitude") == null ? null : Number(text(row, "latitude")),
    longitude: text(row, "longitude") == null ? null : Number(text(row, "longitude")),
    href: "",
  }))).map((marker) => [marker.id, marker]));
  const usinas = bundle.usinas.map((row) => {
    const externalId = text(row, "id") || "";
    const givenLat = text(row, "latitude");
    const givenLng = text(row, "longitude");
    const placed = !givenLat || !givenLng ? cityPlaced.get(externalId) : undefined;
    const customFields: Record<string, string> = placed?.approximate ? { localAproximado: "centro da cidade" } : {};
    return {
    id: id("usina", externalId)!,
    organizationId,
    name: text(row, "name") || "Usina",
    city: text(row, "city"),
    state: text(row, "state"),
    street: text(row, "street"),
    zip: text(row, "zip"),
    latitude: placed ? String(placed.lat) : givenLat,
    longitude: placed ? String(placed.lng) : givenLng,
    customFields,
    powerKwp: num(row, "powerKwp"),
    plan: text(row, "plan") || "spe",
    status: text(row, "status") || "aguardando_integracao",
    portal: text(row, "portal"),
    credentialId: id("integracao", text(row, "credentialId")),
    production1d: text(row, "production1d"),
    production30d: text(row, "production30d"),
    production12m: text(row, "production12m"),
  };
  });
  const clientes = bundle.clientes.map((row) => ({
    id: id("cliente", text(row, "id"))!,
    organizationId,
    name: text(row, "name") || "Cliente",
    personType: text(row, "personType") || "pf",
    cpf: text(row, "cpf"),
    cnpj: text(row, "cnpj"),
    email: text(row, "email"),
    phone: text(row, "phone"),
    city: text(row, "city"),
    state: text(row, "state"),
    street: text(row, "street"),
    customerNumber: text(row, "customerNumber"),
  }));
  const unidades = bundle.unidades.map((row) => ({
    id: id("unidade", text(row, "id"))!,
    organizationId,
    customerId: id("cliente", text(row, "customerId")),
    plantId: id("usina", text(row, "plantId")),
    numeroInstalacao: text(row, "numeroInstalacao") || text(row, "id")!,
    novoNumeroInstalacao: text(row, "novoNumeroInstalacao"),
    nome: text(row, "nome") || text(row, "name") || "UC",
    unidadeGeradora: Boolean(row.unidadeGeradora),
    street: text(row, "street"),
    city: text(row, "city"),
    state: text(row, "state"),
    provider: text(row, "provider") || "equatorialgo",
    billingStatus: text(row, "billingStatus") || "sem_faturamento",
    compensationPercentage: text(row, "compensationPercentage"),
    discountPercentage: text(row, "discountPercentage"),
  }));
  const faturas = bundle.faturas.map((row) => ({
    id: id("fatura", text(row, "id"))!,
    organizationId,
    consumerUnitId: id("unidade", text(row, "consumerUnitId")),
    installationNumber: text(row, "installationNumber"),
    referenceMonth: text(row, "referenceMonth") || "2026-01-01",
    dueDate: text(row, "dueDate"),
    accountValue: num(row, "accountValue"),
    status: Number(row.status ?? 1),
    utilityCompany: text(row, "utilityCompany") || "equatorialgo",
    source: "manual" as const,
  }));
  const cobrancas = bundle.cobrancas.map((row) => ({
    id: id("cobranca", text(row, "id"))!,
    organizationId,
    numberBilling: Number(row.numberBilling ?? 0),
    customerId: id("cliente", text(row, "customerId")) || "",
    plantId: id("usina", text(row, "plantId")),
    amount: num(row, "amount"),
    monthReference: text(row, "monthReference") || "2026-01-01",
    dueDate: text(row, "dueDate"),
    status: text(row, "status") || "pending",
    kind: text(row, "kind") || "cobranca",
    currency: "BRL",
  }));
  const pipelines = new Map<string, { id: string; organizationId: string; name: string }>();
  const phases = new Map<string, { id: string; pipelineId: string; name: string; sortOrder: number }>();
  for (const row of bundle.negocios) {
    const pipelineName = text(row, "pipeline") || "Vendas";
    const phaseName = text(row, "phase") || "Entrada";
    const pipelineId = externalUuid("pipeline", pipelineName);
    if (!pipelines.has(pipelineId)) pipelines.set(pipelineId, { id: pipelineId, organizationId, name: pipelineName });
    const phaseId = externalUuid("fase", `${pipelineName}:${phaseName}`);
    if (!phases.has(phaseId)) phases.set(phaseId, { id: phaseId, pipelineId, name: phaseName, sortOrder: phases.size + 1 });
  }
  const negocios = bundle.negocios.map((row) => {
    const pipelineName = text(row, "pipeline") || "Vendas";
    const phaseName = text(row, "phase") || "Entrada";
    return {
      id: id("negocio", text(row, "id"))!,
      organizationId,
      name: text(row, "name") || "Negócio",
      amount: num(row, "amount"),
      pipelineId: externalUuid("pipeline", pipelineName),
      phaseId: externalUuid("fase", `${pipelineName}:${phaseName}`),
      status: text(row, "status") || "OPEN",
      startDate: text(row, "startDate"),
      estimatedClosingDate: text(row, "estimatedClosingDate"),
      customerId: id("cliente", text(row, "customerId")),
      plantId: id("usina", text(row, "plantId")),
    };
  });
  const atividades = bundle.atividades.map((row) => ({
    id: id("atividade", text(row, "id"))!,
    organizationId,
    title: text(row, "title") || "Atividade",
    type: text(row, "type") || "Email",
    note: text(row, "note"),
    done: Boolean(row.done),
    priority: text(row, "priority") || "LOW",
    customerId: id("cliente", text(row, "customerId")),
    dealId: id("negocio", text(row, "dealId")),
  }));
  return { integracoes, usinas, clientes, unidades, faturas, cobrancas, pipelines: [...pipelines.values()], phases: [...phases.values()], negocios, atividades };
}
