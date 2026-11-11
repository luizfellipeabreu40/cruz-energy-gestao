"use server";

import bcrypt from "bcryptjs";
import { TOTP } from "otpauth";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { duplicatePriorities } from "@/domain/rateio";
import { db } from "@/db";
import {
  apiKeys,
  automations,
  billingRuleGroups,
  consumerUnits,
  conversations,
  customers,
  deals,
  energyCreditSources,
  financialEntries,
  messages,
  organizations,
  paymentLinks,
  plants,
  tasks,
  tickets,
  users,
  webhooks,
} from "@/db/schema";
import { parseEquatorialText } from "@/domain/parse-bill";
import { rewriteBillTextWithAi } from "@/integrations/ai";
import { randomToken, sha256 } from "@/lib/crypto";
import { clearSession, readSession, signSession } from "@/lib/session";
import {
  buildInvestorReport,
  buildMonthlyReport,
  generateCharges,
  ingestBill,
  logAudit,
  emitAutomation,
  removeCharge,
  saveUpload,
  sendChargeEmail,
  setChargeStatus,
  syncPlantGeneration,
  updateChargeDueDate,
  dispatchWebhooks,
} from "@/server/ops";
import { settingsOf } from "@/server/map";

async function actor() {
  const session = await readSession();
  if (!session) redirect("/login");
  return session;
}

export async function login(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const [user] = await db().select().from(users).where(eq(users.email, email));
  if (!user || !user.active || !bcrypt.compareSync(password, user.passwordHash)) redirect("/login?erro=E-mail+ou+senha+inválidos");
  if (user.twoFactorEnabled) {
    const code = String(formData.get("code") || "");
    const valid = user.twoFactorSecret ? TOTP.validate({ token: code, secret: user.twoFactorSecret }) : null;
    if (valid == null) redirect("/login?erro=Informe+o+código+do+autenticador&etapa=2fa");
  }
  await signSession({ id: user.id, organizationId: user.organizationId, name: user.name, email: user.email, role: user.role as "owner", customerId: user.customerId });
  redirect("/painel");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}

export async function importCustomers(formData: FormData) {
  const session = await actor();
  const file = formData.get("file");
  if (!(file instanceof File)) redirect("/clientes/importar?erro=Arquivo+ausente");
  const ExcelJS = (await import("exceljs")).default;
  const book = new ExcelJS.Workbook();
  const bytes = Buffer.from(await file.arrayBuffer());
  await book.xlsx.load(bytes as never);
  const sheet = book.worksheets[0];
  const rejected: string[] = [];
  let created = 0;
  for (let index = 2; index <= sheet.rowCount; index += 1) {
    const row = sheet.getRow(index);
    const name = String(row.getCell(1).text || "").trim();
    const email = String(row.getCell(2).text || "").trim();
    const phone = String(row.getCell(3).text || "").trim();
    const document = String(row.getCell(4).text || "").trim();
    const numero = String(row.getCell(5).text || "").trim();
    const ucName = String(row.getCell(6).text || "").trim();
    if (!name && !numero) continue;
    if (!numero) {
      rejected.push(`Linha ${index}: sem número de instalação`);
      continue;
    }
    const [customer] = await db().insert(customers).values({
      organizationId: session.organizationId,
      name: name || `Cliente ${numero}`,
      email: email || null,
      phone: phone || null,
      cpf: document.length <= 14 ? document : null,
      cnpj: document.length > 14 ? document : null,
      provider: "equatorialgo",
    }).returning();
    await db().insert(consumerUnits).values({
      organizationId: session.organizationId,
      customerId: customer.id,
      numeroInstalacao: numero,
      nome: ucName || name || numero,
      document,
      provider: "equatorialgo",
      discountPercentage: String(row.getCell(7).text || "") || null,
      compensationPercentage: String(row.getCell(8).text || "") || null,
    });
    created += 1;
  }
  await logAudit(session.organizationId, session.id, "import", "customer", null, { created, rejected });
  redirect(`/clientes/importar?criados=${created}&rejeitados=${encodeURIComponent(rejected.join(" | "))}`);
}

export async function createCustomer(formData: FormData) {
  const session = await actor();
  const [customer] = await db().insert(customers).values({
    organizationId: session.organizationId,
    name: String(formData.get("name") || ""),
    personType: String(formData.get("personType") || "pf"),
    cpf: String(formData.get("cpf") || "") || null,
    cnpj: String(formData.get("cnpj") || "") || null,
    email: String(formData.get("email") || "") || null,
    phone: String(formData.get("phone") || "") || null,
    city: String(formData.get("city") || "") || null,
    state: String(formData.get("state") || "GO"),
    provider: "equatorialgo",
    separateBilling: formData.get("separateBilling") === "on",
    assigneeUserId: session.id,
  }).returning();
  await dispatchWebhooks(session.organizationId, "customer.created", { id: customer.id, name: customer.name }, { id: session.id, name: session.name });
  revalidatePath("/clientes");
  redirect(`/clientes/${customer.id}`);
}

export async function createConsumerUnit(formData: FormData) {
  const session = await actor();
  const novo = String(formData.get("novoNumero") || "").replace(/\D/g, "");
  let numero = String(formData.get("numero") || "").trim();
  if (!numero && novo) numero = novo;
  if (!numero) redirect("/unidades/nova?erro=Informe+o+número+da+UC");
  const percentages = formData.getAll("rateio").map(Number).filter((value) => !Number.isNaN(value));
  const priorities = formData.getAll("priority").map((value) => (value === "" ? null : Number(value)));
  const dupes = duplicatePriorities(priorities);
  if (dupes.length) redirect("/unidades/nova?erro=Prioridade+repetida");
  const [uc] = await db().insert(consumerUnits).values({
    organizationId: session.organizationId,
    customerId: String(formData.get("customerId") || "") || null,
    plantId: String(formData.get("plantId") || "") || null,
    numeroInstalacao: numero,
    novoNumeroInstalacao: novo || null,
    nome: String(formData.get("nome") || numero),
    unidadeGeradora: formData.get("geradora") === "on",
    connectionType: Number(formData.get("connectionType") || 1),
    modalidadeTarifaria: Number(formData.get("modalidade") || 8),
    discountPercentage: String(formData.get("discount") || "") || null,
    discountInGracePct: String(formData.get("graceDiscount") || "") || null,
    graceMonths: Number(formData.get("graceMonths") || 0),
    compensationPercentage: String(formData.get("compensation") || percentages[0] || "") || null,
    contractStart: String(formData.get("contractStart") || "") || null,
    contractEnd: String(formData.get("contractEnd") || "") || null,
    provider: String(formData.get("provider") || "equatorialgo"),
    city: String(formData.get("city") || "") || null,
    state: "GO",
    holder: String(formData.get("holder") || "") || null,
    document: String(formData.get("document") || "") || null,
    avgConsumption: String(formData.get("avg") || "") || null,
  }).returning();
  const generatorId = String(formData.get("generatorId") || "");
  if (generatorId && percentages[0]) {
    await db().insert(energyCreditSources).values({ consumerUnitId: uc.id, generatorUnitId: generatorId, percentage: String(percentages[0]), recommendedPercentage: String(formData.get("recommended") || "") || null, priority: priorities[0] });
  }
  revalidatePath("/unidades");
  redirect(`/unidades/${uc.id}`);
}

export async function saveManualBill(formData: FormData) {
  const session = await actor();
  const bill = await ingestBill({
    organizationId: session.organizationId,
    userId: session.id,
    source: "manual",
    manual: {
      installationNumber: String(formData.get("installation") || ""),
      referenceMonth: `${String(formData.get("month") || "2026-10")}-01`,
      dueDate: String(formData.get("dueDate") || "") || null,
      accountValue: Number(formData.get("account") || 0),
      publicLighting: Number(formData.get("lighting") || 0),
      document: String(formData.get("document") || "") || null,
      holder: String(formData.get("holder") || "") || null,
      utility: "equatorialgo",
      hfp: {
        consumptionKwh: Number(formData.get("consumption") || 0),
        compensatedKwh: Number(formData.get("compensated") || 0),
        uncompensatedKwh: Number(formData.get("uncompensated") || 0),
        injectionKwh: Number(formData.get("injection") || 0),
        fullTariff: Number(formData.get("tariff") || 0),
        creditBalanceKwh: Number(formData.get("balance") || 0),
      },
      blocks: {
        hfp: {
          consumptionKwh: Number(formData.get("consumption") || 0),
          compensatedKwh: Number(formData.get("compensated") || 0),
          uncompensatedKwh: Number(formData.get("uncompensated") || 0),
          injectionKwh: Number(formData.get("injection") || 0),
          fullTariff: Number(formData.get("tariff") || 0),
          creditBalanceKwh: Number(formData.get("balance") || 0),
          gdDiscountValue: Number(formData.get("gd2") || 0),
          otherValuesSpe: Number(formData.get("spe") || 0),
          fines: Number(formData.get("fines") || 0),
          compensatedValue: Number(formData.get("compensatedValue") || 0),
          hasFlag: formData.get("flag") === "on" ? 1 : 0,
        },
      },
      fineItems: formData.get("fineDetail") ? [{ description: String(formData.get("fineDetail")), value: Number(formData.get("fines") || 0) }] : [],
    },
  });
  revalidatePath("/faturas");
  redirect(`/faturas/${bill.id}`);
}

export async function uploadBill(formData: FormData) {
  const session = await actor();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/faturas/nova?erro=Arquivo+vazio");
  const bytes = Buffer.from(await file.arrayBuffer());
  const fileId = await saveUpload(session.organizationId, file.name, bytes, file.type || "application/octet-stream");
  const isXml = file.name.toLowerCase().endsWith(".xml") || file.type.includes("xml");
  let text = bytes.toString("utf8");
  if (!isXml && file.type.includes("pdf")) {
    const pdfParse = (await import("pdf-parse")).default as (data: Buffer) => Promise<{ text: string }>;
    text = (await pdfParse(bytes)).text;
  }
  if (!isXml && parseEquatorialText(text).confidence < 0.5) {
    const rewritten = await rewriteBillTextWithAi(text);
    if (rewritten) text = rewritten;
  }
  const bill = await ingestBill({ organizationId: session.organizationId, userId: session.id, source: isXml ? "xml" : "pdf", text, fileId });
  revalidatePath("/faturas");
  redirect(`/faturas/${bill.id}`);
}

export async function generateChargesAction(formData: FormData) {
  const session = await actor();
  const month = String(formData.get("month") || "2026-10");
  const kind = String(formData.get("kind") || "demonstrativo") as "demonstrativo" | "cobranca";
  const ucIds = formData.getAll("ucId").flatMap((value) => String(value).split(",")).filter(Boolean);
  const result = await generateCharges({ organizationId: session.organizationId, userId: session.id, month, kind, ucIds });
  revalidatePath("/cobrancas");
  const first = result.created[0];
  if (first) redirect(`/cobrancas/${first}`);
  redirect(`/cobrancas/gerar?aviso=${encodeURIComponent(result.skipped.map((item) => item.reasons.join(", ")).join(" | ") || "Nenhuma cobrança gerada")}`);
}

export async function markPaid(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  await setChargeStatus(session.organizationId, session.id, id, "paid");
  revalidatePath(`/cobrancas/${id}`);
}

export async function markPending(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  await setChargeStatus(session.organizationId, session.id, id, "pending");
  revalidatePath(`/cobrancas/${id}`);
}

export async function changeDueDate(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  try {
    await updateChargeDueDate(session.organizationId, session.id, id, String(formData.get("dueDate")));
  } catch (error) {
    redirect(`/cobrancas/${id}?erro=${encodeURIComponent(error instanceof Error ? error.message : "Data inválida")}`);
  }
  revalidatePath(`/cobrancas/${id}`);
}

export async function deleteCharge(formData: FormData) {
  const session = await actor();
  await removeCharge(session.organizationId, session.id, String(formData.get("id")));
  revalidatePath("/cobrancas");
  redirect("/cobrancas");
}

export async function emailCharge(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  await sendChargeEmail(session.organizationId, session.id, id);
  revalidatePath(`/cobrancas/${id}`);
}

export async function createDeal(formData: FormData) {
  const session = await actor();
  const [deal] = await db().insert(deals).values({
    organizationId: session.organizationId,
    name: String(formData.get("name")),
    amount: String(formData.get("amount") || "0"),
    pipelineId: String(formData.get("pipelineId")),
    phaseId: String(formData.get("phaseId")),
    status: "OPEN",
    assigneeUserId: session.id,
  }).returning();
  await emitAutomation(session.organizationId, "negocio", "criado", deal.id, { "negocio.status": "OPEN", name: deal.name, email: session.email }, session.id);
  await dispatchWebhooks(session.organizationId, "deal.created", { id: deal.id, name: deal.name }, { id: session.id, name: session.name });
  revalidatePath("/negocios");
  redirect(`/negocios/${deal.id}`);
}

export async function moveDeal(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  const phaseId = String(formData.get("phaseId"));
  const status = String(formData.get("status") || "OPEN");
  await db().update(deals).set({ phaseId, status, updatedAt: new Date(), lossReason: String(formData.get("lossReason") || "") || null }).where(eq(deals.id, id));
  await dispatchWebhooks(session.organizationId, status === "OPEN" ? "deal.phase_changed" : "deal.status_changed", { id, status, phaseId }, { id: session.id, name: session.name });
  revalidatePath("/negocios");
}

export async function createTask(formData: FormData) {
  const session = await actor();
  await db().insert(tasks).values({
    organizationId: session.organizationId,
    title: String(formData.get("title")),
    type: String(formData.get("type") || "Email"),
    priority: String(formData.get("priority") || "LOW"),
    note: String(formData.get("note") || ""),
    assigneeUserId: session.id,
  });
  revalidatePath("/tarefas");
}

export async function toggleTask(formData: FormData) {
  const id = String(formData.get("id"));
  const done = formData.get("done") === "true";
  await db().update(tasks).set({ done: !done, closedAt: done ? null : new Date() }).where(eq(tasks.id, id));
  revalidatePath("/tarefas");
}

export async function createTicket(formData: FormData) {
  const session = await actor();
  const [ticket] = await db().insert(tickets).values({
    organizationId: session.organizationId,
    title: String(formData.get("title")),
    description: String(formData.get("description") || ""),
    type: String(formData.get("type")),
    priority: String(formData.get("priority") || "LOW"),
    plantId: String(formData.get("plantId") || "") || null,
    status: "aberto",
    assigneeUserId: session.id,
    requestDate: new Date().toISOString().slice(0, 10),
    showInInvestorReport: formData.get("investor") === "on",
  }).returning();
  await dispatchWebhooks(session.organizationId, "ticket.created", { id: ticket.id, title: ticket.title }, { id: session.id, name: session.name });
  const { addTimeline } = await import("@/server/ops");
  await addTimeline(session.organizationId, "ticket", ticket.id, "Chamado aberto", ticket.description || "", session.id);
  revalidatePath("/chamados");
  redirect(`/chamados/${ticket.id}`);
}

export async function addFinancialEntry(formData: FormData) {
  const ticketId = String(formData.get("ticketId"));
  await db().insert(financialEntries).values({
    ticketId,
    kind: String(formData.get("kind")),
    value: String(formData.get("value")),
    recurrence: "fixo",
    competenceMonth: `${String(formData.get("month") || "2026-10")}-01`,
    description: String(formData.get("description") || ""),
  });
  const { addTimeline } = await import("@/server/ops");
  const session = await actor();
  await addTimeline(session.organizationId, "ticket", ticketId, "Lançamento financeiro", `${formData.get("kind")} ${formData.get("value")}`, session.id);
  revalidatePath(`/chamados/${ticketId}`);
}

export async function saveAutomation(formData: FormData) {
  const session = await actor();
  const steps = JSON.parse(String(formData.get("steps") || "[]"));
  await db().insert(automations).values({
    organizationId: session.organizationId,
    name: String(formData.get("name")),
    enabled: formData.get("enabled") === "on",
    triggerKind: String(formData.get("triggerKind") || "evento"),
    triggerEntity: String(formData.get("entity") || "cobranca"),
    triggerEvent: String(formData.get("event") || "criado"),
    runOnBulk: formData.get("bulk") === "on",
    steps,
  });
  revalidatePath("/automacoes");
}

export async function toggleAutomation(formData: FormData) {
  const id = String(formData.get("id"));
  await db().update(automations).set({ enabled: formData.get("enabled") !== "true", updatedAt: new Date() }).where(eq(automations.id, id));
  revalidatePath("/automacoes");
}

export async function replyInbox(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  await db().insert(messages).values({ conversationId: id, direction: "out", body: String(formData.get("body")) });
  await db().update(conversations).set({ unread: false, updatedAt: new Date() }).where(eq(conversations.id, id));
  revalidatePath("/inbox");
  await logAudit(session.organizationId, session.id, "inbox_reply", "conversation", id, {});
}

export async function syncNow(formData: FormData) {
  const session = await actor();
  const plantId = String(formData.get("plantId") || "") || undefined;
  await syncPlantGeneration(session.organizationId, plantId);
  revalidatePath("/usinas");
}

export async function makeReport(formData: FormData) {
  const session = await actor();
  const plantId = String(formData.get("plantId"));
  const month = String(formData.get("month") || "2026-10");
  const kind = String(formData.get("kind"));
  if (kind === "investidor") await buildInvestorReport(session.organizationId, plantId, month);
  else await buildMonthlyReport(session.organizationId, plantId, month);
  revalidatePath("/relatorios");
}

export async function createLink(formData: FormData) {
  const session = await actor();
  const { asaasGateway } = await import("@/integrations/asaas");
  const gateway = asaasGateway({ mode: "mock", apiKey: null, pixKeyConfigured: true });
  const value = String(formData.get("value") || "0");
  const kind = String(formData.get("kind") || "unica") as "unica";
  const remote = await gateway.createPaymentLink({ name: String(formData.get("name")), description: String(formData.get("description") || ""), value, kind, installments: Number(formData.get("installments") || 1) });
  await db().insert(paymentLinks).values({ organizationId: session.organizationId, name: String(formData.get("name")), description: String(formData.get("description") || ""), value, kind, installments: Number(formData.get("installments") || 1), url: remote.url, externalId: remote.id, status: "ativo" });
  revalidatePath("/cobrancas/links");
}

export async function createApiKey() {
  const session = await actor();
  await db().update(apiKeys).set({ enabled: false }).where(eq(apiKeys.organizationId, session.organizationId));
  const token = `ce_${randomToken(16)}`;
  await db().insert(apiKeys).values({ organizationId: session.organizationId, name: "Chave principal", prefix: token.slice(0, 10), keyHash: sha256(token), enabled: true });
  redirect(`/configuracoes?chave=${token}#api`);
}

export async function createWebhook(formData: FormData) {
  const session = await actor();
  await db().insert(webhooks).values({
    organizationId: session.organizationId,
    name: String(formData.get("name") || "Webhook"),
    url: String(formData.get("url")),
    events: String(formData.get("events") || "deal.created").split(",").map((item) => item.trim()),
    secret: randomToken(12),
  });
  revalidatePath("/configuracoes");
}

export async function saveCompany(formData: FormData) {
  const session = await actor();
  await db().update(organizations).set({
    name: String(formData.get("name") || "Cruz Energy"),
    cnpj: String(formData.get("cnpj") || ""),
    email: String(formData.get("email") || ""),
    phone: String(formData.get("phone") || ""),
    city: String(formData.get("city") || ""),
    domain: String(formData.get("domain") || ""),
    senderEmail: String(formData.get("sender") || ""),
    updatedAt: new Date(),
  }).where(eq(organizations.id, session.organizationId));
  revalidatePath("/configuracoes");
}

export async function saveSettings(formData: FormData) {
  const session = await actor();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, session.organizationId));
  const current = settingsOf(org?.settings);
  const next = {
    ...current,
    prBelowPct: Number(formData.get("prBelow") || current.prBelowPct),
    prAlertEveryDays: Number(formData.get("prDays") || current.prAlertEveryDays),
    overdueMode: String(formData.get("overdueMode") || current.overdueMode),
    rateioMode: String(formData.get("rateioMode") || current.rateioMode),
    investorMissingBills: String(formData.get("investorMissing") || current.investorMissingBills),
    auditToleranceKwh: Number(formData.get("tolerance") || current.auditToleranceKwh),
    law14300Notice: String(formData.get("law") ?? current.law14300Notice),
    autoCaptureEnabled: formData.get("autoCapture") === "on",
  };
  await db().update(organizations).set({ settings: next, updatedAt: new Date() }).where(eq(organizations.id, session.organizationId));
  revalidatePath("/configuracoes");
}

export async function inviteUser(formData: FormData) {
  const session = await actor();
  const email = String(formData.get("email")).toLowerCase();
  const hash = bcrypt.hashSync(String(formData.get("password") || "cruz-demo"), 8);
  await db().insert(users).values({ organizationId: session.organizationId, name: String(formData.get("name")), email, passwordHash: hash, role: String(formData.get("role") || "membro"), phone: String(formData.get("phone") || "") || null, inviteStatus: "convidado" });
  revalidatePath("/configuracoes");
}

export async function restoreEntity(formData: FormData) {
  const tableName = String(formData.get("table"));
  const id = String(formData.get("id"));
  const map = { plants, customers, consumerUnits, deals, tasks, tickets, automations } as const;
  const table = map[tableName as keyof typeof map];
  if (!table) return;
  await db().update(table).set({ deletedAt: null }).where(eq(table.id, id));
  revalidatePath("/configuracoes");
}

export async function softDelete(formData: FormData) {
  const session = await actor();
  const tableName = String(formData.get("table"));
  const id = String(formData.get("id"));
  const map = { plants, customers, consumerUnits } as const;
  const table = map[tableName as keyof typeof map];
  if (!table) return;
  await db().update(table).set({ deletedAt: new Date() }).where(and(eq(table.id, id), eq(table.organizationId, session.organizationId)));
  revalidatePath("/configuracoes");
  redirect("/configuracoes#lixeira");
}

export async function duplicateRule(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id"));
  const [rule] = await db().select().from(billingRuleGroups).where(eq(billingRuleGroups.id, id));
  if (!rule) return;
  await db().insert(billingRuleGroups).values({ ...rule, id: crypto.randomUUID(), name: `${rule.name} (cópia)`, organizationId: session.organizationId, createdAt: new Date(), updatedAt: new Date() });
  revalidatePath("/regras");
}

void isNull;
