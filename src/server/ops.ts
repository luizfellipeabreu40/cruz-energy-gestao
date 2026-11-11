import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { planAutomation, type AutomationStep } from "@/domain/automation";
import { auditBill, creditReceivedFromRateio } from "@/domain/audit";
import { calculateChargeGroup, unifiesByCustomer } from "@/domain/billing/calculate";
import { assessEligibility } from "@/domain/billing/eligibility";
import { assertDueDateNotInPast } from "@/domain/billing/due-date";
import { previewFineInterest } from "@/domain/billing/interest";
import { resolveRule } from "@/domain/billing/precedence";
import { calculateCommission, shouldReverseCommission } from "@/domain/commission";
import { evaluateFormula } from "@/domain/formula";
import { calculateInvestor } from "@/domain/investor";
import { parseBillXml, parseEquatorialText } from "@/domain/parse-bill";
import { derivePlantStatus, nextCredentialStatus, performanceRatio, shouldRaisePrAlert } from "@/domain/plant";
import { duplicatePriorities, rateioAvailability, rateioDecision } from "@/domain/rateio";
import { calculateSavings, equivalences, generatorConsumptionTotal, simultaneousKwh } from "@/domain/savings";
import { renderTemplate } from "@/domain/templates";
import { isPaidStatus, ucBillingStatus } from "@/domain/uc-status";
import { db } from "@/db";
import {
  apiKeys,
  auditLogs,
  automationRuns,
  automations,
  billingRuleGroups,
  chargeCommissions,
  chargeUnits,
  charges,
  consumerUnits,
  conversations,
  customers,
  emailLogs,
  emailTemplates,
  energyBillPlants,
  energyBills,
  energyCreditSources,
  financialEntries,
  investorReports,
  investorRuleGroups,
  jobs,
  mailboxes,
  messages,
  monthlyReports,
  notifications,
  organizations,
  paymentLinks,
  paymentProviderAccounts,
  plantAlerts,
  plantCredentials,
  plantGenerations,
  plants,
  segments,
  storedFiles,
  tasks,
  tickets,
  timelineEvents,
  users,
  webhookDeliveries,
  webhooks,
  devices,
  commissionRuleGroups,
} from "@/db/schema";
import { asaasGateway, mapAsaasEvent } from "@/integrations/asaas";
import { deferredIntegrations, mailer } from "@/integrations/mail";
import { solplanetPortal } from "@/integrations/solplanet";
import { decryptSecret, sha256 } from "@/lib/crypto";
import { todayISO } from "@/server/dates";
import {
  billFromRow,
  commissionFromRow,
  customerDocument,
  investorFromRow,
  num,
  ruleFromRow,
  settingsOf,
  ucFromRow,
} from "@/server/map";

export async function logAudit(organizationId: string, userId: string | null, action: string, entityType: string, entityId: string | null, payload: Record<string, unknown> = {}) {
  await db().insert(auditLogs).values({ organizationId, userId, action, entityType, entityId, payload });
}

export async function addTimeline(organizationId: string, entityType: string, entityId: string, title: string, body?: string, userId?: string | null, kind = "evento") {
  await db().insert(timelineEvents).values({ organizationId, entityType, entityId, title, body, userId: userId ?? null, kind });
}

async function notify(organizationId: string, kind: string, title: string, body: string, href?: string) {
  await db().insert(notifications).values({ organizationId, kind, title, body, href });
}

export async function dispatchWebhooks(organizationId: string, event: string, entity: Record<string, unknown>, actor?: { id: string; name: string }) {
  const hooks = await db().select().from(webhooks).where(and(eq(webhooks.organizationId, organizationId), eq(webhooks.enabled, true)));
  for (const hook of hooks) {
    if (!(hook.events ?? []).includes(event) && !(hook.events ?? []).includes("*")) continue;
    const payload = { event, secret: hook.secret, payload: { [event.split(".")[0] || "entity"]: entity, triggered_by: actor ?? null } };
    let status = "pending";
    let responseStatus: number | null = null;
    try {
      const response = await fetch(hook.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      responseStatus = response.status;
      status = response.ok ? "delivered" : "failed";
    } catch {
      status = "failed";
    }
    await db().insert(webhookDeliveries).values({ webhookId: hook.id, event, payload, status, attempts: 1, responseStatus });
  }
}

export async function saveUpload(organizationId: string, filename: string, data: Buffer, mime: string) {
  const id = crypto.randomUUID();
  const dir = path.join(process.cwd(), "storage", organizationId);
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, id);
  await writeFile(target, data);
  await db().insert(storedFiles).values({ id, organizationId, filename, mime, path: target });
  return id;
}

export async function readUpload(id: string) {
  const [file] = await db().select().from(storedFiles).where(eq(storedFiles.id, id));
  if (!file) return null;
  const data = await readFile(file.path);
  return { file, data };
}

type Loaded = Awaited<ReturnType<typeof loadBillingContext>>;

async function loadBillingContext(organizationId: string) {
  const [org] = await db().select().from(organizations).where(eq(organizations.id, organizationId));
  const ruleRows = await db().select().from(billingRuleGroups).where(and(eq(billingRuleGroups.organizationId, organizationId), isNull(billingRuleGroups.deletedAt)));
  const segmentRows = await db().select().from(segments).where(eq(segments.organizationId, organizationId));
  const [provider] = await db().select().from(paymentProviderAccounts).where(eq(paymentProviderAccounts.organizationId, organizationId));
  const commissionRows = await db().select().from(commissionRuleGroups).where(and(eq(commissionRuleGroups.organizationId, organizationId), isNull(commissionRuleGroups.deletedAt)));
  return { org, rules: ruleRows, segments: segmentRows, provider, commissions: commissionRows, settings: settingsOf(org?.settings) };
}

function matchesSegment(filters: Record<string, unknown>[], customer: typeof customers.$inferSelect, uc: typeof consumerUnits.$inferSelect) {
  if (!filters.length) return true;
  return filters.every((filter) => {
    const field = String(filter.field ?? "");
    const value = String(filter.value ?? "");
    if (field === "separateBilling") return String(customer.separateBilling) === value || (value === "true" && customer.separateBilling) || (value === "Sim" && customer.separateBilling);
    if (field === "tag") return (customer.tags ?? []).includes(value);
    if (field === "numeroInstalacao") return uc.numeroInstalacao === value || (Array.isArray(filter.values) && (filter.values as string[]).includes(uc.numeroInstalacao));
    return String((customer.customFields ?? {})[field] ?? "") === value;
  });
}

export async function previewCharges(organizationId: string, month: string, plantId?: string) {
  const ctx = await loadBillingContext(organizationId);
  const reference = `${month.slice(0, 7)}-01`;
  const ucRows = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, organizationId), isNull(consumerUnits.deletedAt)));
  const filtered = plantId ? ucRows.filter((uc) => uc.plantId === plantId) : ucRows;
  const customerIds = [...new Set(filtered.map((uc) => uc.customerId).filter(Boolean))] as string[];
  const customerRows = customerIds.length ? await db().select().from(customers).where(inArray(customers.id, customerIds)) : [];
  const billRows = await db().select().from(energyBills).where(and(eq(energyBills.organizationId, organizationId), eq(energyBills.referenceMonth, reference), isNull(energyBills.deletedAt)));
  const openCharges = await db().select().from(charges).where(and(eq(charges.organizationId, organizationId), eq(charges.monthReference, reference), isNull(charges.deletedAt)));
  const links = openCharges.length ? await db().select().from(chargeUnits).where(inArray(chargeUnits.chargeId, openCharges.map((charge) => charge.id))) : [];
  const rules = ctx.rules.map(ruleFromRow);
  const byId = new Map(rules.map((rule) => [rule.id, rule]));
  const account = ctx.org?.defaultBillingRuleGroupId ? byId.get(ctx.org.defaultBillingRuleGroupId) ?? null : rules[0] ?? null;
  const plantRows = await db().select({ id: plants.id, billingRuleGroupId: plants.billingRuleGroupId }).from(plants).where(eq(plants.organizationId, organizationId));
  const plantRuleById = new Map(plantRows.map((plant) => [plant.id, plant.billingRuleGroupId]));

  const prepared = filtered.map((uc) => {
    const customer = customerRows.find((item) => item.id === uc.customerId) ?? null;
    const segment = ctx.segments
      .filter((item) => customer && matchesSegment(item.filters ?? [], customer, uc))
      .sort((a, b) => b.priority - a.priority)[0];
    const plantRuleId = uc.plantId ? plantRuleById.get(uc.plantId) : null;
    const resolved = resolveRule({
      segment: segment?.billingRuleGroupId ? byId.get(segment.billingRuleGroupId) ?? null : null,
      plant: plantRuleId ? byId.get(plantRuleId) ?? null : null,
      account,
    });
    const bill = billRows.find((item) => item.consumerUnitId === uc.id) ?? null;
    return { uc, customer, bill, rule: resolved.rule, source: resolved.source, segmentName: segment?.name ?? null };
  });

  const buckets = new Map<string, typeof prepared>();
  for (const item of prepared) {
    if (!item.rule || !item.customer) {
      buckets.set(`solo:${item.uc.id}`, [item]);
      continue;
    }
    const key = unifiesByCustomer(item.rule) ? `${item.customer.id}:${item.rule.id}` : `uc:${item.uc.id}`;
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  }

  return [...buckets.values()].map((group) => {
    const first = group[0];
    const rule = first.rule;
    const draft = rule
      ? calculateChargeGroup(rule, group.filter((item) => item.bill).map((item) => ({ uc: ucFromRow(item.uc), bill: billFromRow(item.bill!) })), { ...defaultCalc(ctx), generatedOn: todayISO() })
      : null;
    const billedKinds = new Map<string, Set<string>>();
    for (const link of links) {
      const charge = openCharges.find((item) => item.id === link.chargeId);
      if (!charge) continue;
      const set = billedKinds.get(link.consumerUnitId) ?? new Set<string>();
      set.add(charge.kind);
      billedKinds.set(link.consumerUnitId, set);
    }
    const gatewayReady = Boolean(ctx.provider);
    const assess = (kind: "demonstrativo" | "cobranca") => {
      const already = group.some((item) => billedKinds.get(item.uc.id)?.has(kind));
      if (!first.customer || !rule) {
        return { status: "nao_apto" as const, reasons: [{ code: "MISSING_RULE", label: "Sem regra de cobrança" }] };
      }
      return assessEligibility({
        customer: { name: first.customer.name, email: first.customer.email, document: customerDocument(first.customer), phone: first.customer.phone },
        uc: ucFromRow(first.uc),
        bill: first.bill ? billFromRow(first.bill) : null,
        billStatus: first.bill?.status,
        alreadyBilled: already,
        rule,
        dueDateError: draft?.dueDateError,
        gatewayReady,
        kind,
        total: draft?.total,
      });
    };
    return {
      ucIds: group.map((item) => item.uc.id),
      customer: first.customer,
      units: group.map((item) => item.uc),
      rule: rule ? { id: rule.id, name: rule.name } : null,
      source: first.source,
      segmentName: first.segmentName,
      draft,
      demonstrativo: assess("demonstrativo"),
      cobranca: assess("cobranca"),
    };
  });
}

function defaultCalc(_ctx: Loaded) {
  return {
    generatedOn: todayISO(),
    combinationOrder: "fixed_then_discount_then_gd2" as const,
    rounding: "per_line" as const,
    graceDiscountMode: "use_grace_discount_when_compensated" as const,
    emptyDueDaysMode: "zero_days" as const,
    fixedDayMonth: "month_after_reference" as const,
    hpTariffFallback: "use_hfp" as const,
    utilityInclusion: "account_value_when_unified" as const,
  };
}

export async function generateCharges(input: { organizationId: string; userId: string; month: string; kind: "demonstrativo" | "cobranca"; ucIds: string[] }) {
  const preview = await previewCharges(input.organizationId, input.month);
  const chosen = preview.filter((group) => group.ucIds.some((id) => input.ucIds.includes(id)));
  const ctx = await loadBillingContext(input.organizationId);
  const gateway = asaasGateway(ctx.provider ? { mode: ctx.provider.mode, apiKey: decryptSecret(ctx.provider.apiKeyEnc), pixKeyConfigured: ctx.provider.pixKeyConfigured } : null);
  const created: string[] = [];
  const skipped: { name: string; reasons: string[] }[] = [];
  for (const group of chosen) {
    const eligibility = input.kind === "cobranca" ? group.cobranca : group.demonstrativo;
    if (eligibility.status !== "apto" || !group.draft || !group.customer) {
      skipped.push({ name: group.customer?.name ?? group.units[0]?.nome ?? "UC", reasons: eligibility.reasons.map((reason) => reason.label) });
      continue;
    }
    let barcode: string | null = null;
    let pix: string | null = null;
    let transactionId: string | null = null;
    let documentUrl: string | null = null;
    let status = "pending";
    if (input.kind === "cobranca") {
      const remote = await gateway.createCharge({
        customerName: group.customer.name,
        document: customerDocument(group.customer),
        email: group.customer.email || "",
        value: group.draft.total,
        dueDate: group.draft.dueDate || todayISO(),
        description: `Cruz Energy ${input.month}`,
        externalReference: group.ucIds.join(","),
      });
      barcode = remote.identificationField;
      pix = remote.pixPayload;
      transactionId = remote.id;
      documentUrl = remote.bankSlipUrl;
      status = "pending_payment";
    }
    const [{ max }] = await db().select({ max: sql<number>`coalesce(max(${charges.numberBilling}), 1000)` }).from(charges);
    const [charge] = await db().insert(charges).values({
      organizationId: input.organizationId,
      numberBilling: Number(max) + 1,
      customerId: group.customer.id,
      plantId: group.units[0]?.plantId,
      amount: group.draft.total,
      monthReference: `${input.month.slice(0, 7)}-01`,
      dueDate: group.draft.dueDate,
      status,
      paymentMethod: input.kind === "cobranca" ? "boleto_pix" : null,
      documentUrl,
      barCode: barcode,
      pixCopyPaste: pix,
      transactionId,
      kind: input.kind,
      appliedRuleGroupId: group.rule?.id,
      appliedRuleName: group.rule?.name,
      shouldUnify: group.draft.unifyWithUtility || group.draft.unifyByCustomer,
      discountPercentage: group.draft.appliedDiscountPct == null ? null : String(group.draft.appliedDiscountPct),
      attachUtilityBill: group.draft.attachUtilityBill,
      breakdown: group.draft as unknown as Record<string, unknown>,
      customerSnapshot: { name: group.customer.name, document: customerDocument(group.customer), email: group.customer.email, phone: group.customer.phone },
      providerData: transactionId ? { provider: "asaas", provider_object_id: transactionId, mode: gateway.mode } : { provider: gateway.mode === "mock" ? "asaas" : "asaas", mode: gateway.mode },
    }).returning();
    await db().insert(chargeUnits).values(group.ucIds.map((consumerUnitId) => ({ chargeId: charge.id, consumerUnitId, billId: null })));
    created.push(charge.id);
    await addTimeline(input.organizationId, "customer", group.customer.id, input.kind === "cobranca" ? "Cobrança gerada" : "Demonstrativo gerado", `Mês ${input.month} · ${group.rule?.name}`, input.userId);
    await refreshUcStatuses(group.ucIds, input.month);
    await emitAutomation(input.organizationId, "cobranca", "criado", charge.id, { "cobranca.status": status, name: group.customer.name }, input.userId);
  }
  await logAudit(input.organizationId, input.userId, "generate_charges", "charge", null, { month: input.month, kind: input.kind, created: created.length });
  return { created, skipped };
}

export async function refreshUcStatuses(ucIds: string[], month: string) {
  for (const ucId of ucIds) {
    const links = await db().select().from(chargeUnits).where(eq(chargeUnits.consumerUnitId, ucId));
    const ids = links.map((link) => link.chargeId);
    const rows = ids.length ? await db().select().from(charges).where(and(inArray(charges.id, ids), isNull(charges.deletedAt))) : [];
    const [uc] = await db().select().from(consumerUnits).where(eq(consumerUnits.id, ucId));
    const billable = Boolean(uc && (uc.discountPercentage != null || uc.compensationPercentage != null));
    const status = ucBillingStatus(rows.map((row) => ({ status: row.status, month: String(row.monthReference) })), month, billable);
    await db().update(consumerUnits).set({ billingStatus: status, updatedAt: new Date() }).where(eq(consumerUnits.id, ucId));
  }
}

export async function setChargeStatus(organizationId: string, userId: string, chargeId: string, next: "paid" | "pending") {
  const [charge] = await db().select().from(charges).where(and(eq(charges.id, chargeId), eq(charges.organizationId, organizationId)));
  if (!charge) throw new Error("Cobrança não encontrada");
  const ctx = await loadBillingContext(organizationId);
  const status = next === "paid" ? "paid" : "pending";
  await db().update(charges).set({
    status,
    paidDate: next === "paid" ? todayISO() : null,
    amountPaid: next === "paid" ? charge.amount : null,
    updatedAt: new Date(),
  }).where(eq(charges.id, chargeId));
  if (next === "paid") await applyCommission(ctx, charge, userId);
  if (next === "pending") {
    await db().update(chargeCommissions).set({ status: "estornada" }).where(eq(chargeCommissions.chargeId, chargeId));
  }
  const links = await db().select().from(chargeUnits).where(eq(chargeUnits.chargeId, chargeId));
  await refreshUcStatuses(links.map((link) => link.consumerUnitId), String(charge.monthReference).slice(0, 7));
  await addTimeline(organizationId, "customer", charge.customerId, next === "paid" ? "Cobrança marcada como paga" : "Cobrança marcada como pendente", `Cobrança ${charge.numberBilling}`, userId);
  await notify(organizationId, "charge_paid", next === "paid" ? "Cobrança paga" : "Cobrança reaberta", `Cobrança ${charge.numberBilling}`, `/cobrancas/${chargeId}`);
  await emitAutomation(organizationId, "cobranca", "atualizado", chargeId, { "cobranca.status": status }, userId);
  await dispatchWebhooks(organizationId, "charge.status_changed", { id: chargeId, status }, { id: userId, name: "usuario" });
}

async function applyCommission(ctx: Loaded, charge: typeof charges.$inferSelect, userId: string) {
  const existing = await db().select().from(chargeCommissions).where(eq(chargeCommissions.chargeId, charge.id));
  if (existing.some((item) => item.status !== "estornada")) return;
  const [customer] = await db().select().from(customers).where(eq(customers.id, charge.customerId));
  const plant = charge.plantId ? (await db().select().from(plants).where(eq(plants.id, charge.plantId)))[0] : null;
  const rules = ctx.commissions.map(commissionFromRow);
  const byId = new Map(ctx.commissions.map((row, index) => [row.id, rules[index]]));
  const account = ctx.org?.defaultCommissionRuleGroupId ? byId.get(ctx.org.defaultCommissionRuleGroupId) ?? null : rules[0] ?? null;
  const plantRule = plant?.commissionRuleGroupId ? byId.get(plant.commissionRuleGroupId) ?? null : null;
  const rule = plantRule ?? account;
  if (!rule) return;
  const previous = await db().select().from(charges).where(and(eq(charges.customerId, charge.customerId), eq(charges.status, "paid"), isNull(charges.deletedAt)));
  const isFirst = previous.filter((item) => item.id !== charge.id).length === 0;
  const result = calculateCommission({
    rule,
    accountDefault: account,
    isFirstPaidCharge: isFirst,
    chargeAmount: charge.amount,
    hasSeller: Boolean(customer?.assigneeUserId),
  });
  await db().insert(chargeCommissions).values({
    chargeId: charge.id,
    sellerUserId: customer?.assigneeUserId,
    amount: result.amount,
    status: result.applicable ? "a_pagar" : "nao_se_aplica",
    ruleSnapshot: { ...rule, isFirst },
  });
  await db().update(charges).set({ commissionAmount: result.amount, commissionStatus: result.applicable ? "a_pagar" : "nao_se_aplica" }).where(eq(charges.id, charge.id));
  await logAudit(charge.organizationId, userId, "commission", "charge", charge.id, { amount: result.amount, applicable: result.applicable });
}

export async function updateChargeDueDate(organizationId: string, userId: string, chargeId: string, dueDate: string) {
  const error = assertDueDateNotInPast(dueDate, todayISO());
  if (error) throw new Error(error);
  const [charge] = await db().select().from(charges).where(and(eq(charges.id, chargeId), eq(charges.organizationId, organizationId)));
  if (!charge) throw new Error("Cobrança não encontrada");
  await db().update(charges).set({ dueDate, updatedAt: new Date() }).where(eq(charges.id, chargeId));
  await logAudit(organizationId, userId, "update_due_date", "charge", chargeId, { dueDate });
}

export async function removeCharge(organizationId: string, userId: string, chargeId: string) {
  const [charge] = await db().select().from(charges).where(and(eq(charges.id, chargeId), eq(charges.organizationId, organizationId)));
  if (!charge) return;
  if (charge.transactionId) {
    const ctx = await loadBillingContext(organizationId);
    const gateway = asaasGateway(ctx.provider ? { mode: ctx.provider.mode, apiKey: decryptSecret(ctx.provider.apiKeyEnc), pixKeyConfigured: ctx.provider.pixKeyConfigured } : null);
    await gateway.cancelCharge(charge.transactionId).catch(() => undefined);
  }
  await db().update(charges).set({ deletedAt: new Date(), status: "canceled" }).where(eq(charges.id, chargeId));
  if (shouldReverseCommission("canceled")) {
    await db().update(chargeCommissions).set({ status: "estornada" }).where(eq(chargeCommissions.chargeId, chargeId));
  }
  const links = await db().select().from(chargeUnits).where(eq(chargeUnits.chargeId, chargeId));
  await refreshUcStatuses(links.map((link) => link.consumerUnitId), String(charge.monthReference).slice(0, 7));
  await logAudit(organizationId, userId, "delete", "charge", chargeId, {});
}

export async function sendChargeEmail(organizationId: string, userId: string, chargeId: string) {
  const [charge] = await db().select().from(charges).where(eq(charges.id, chargeId));
  const [customer] = await db().select().from(customers).where(eq(customers.id, charge.customerId));
  const [org] = await db().select().from(organizations).where(eq(organizations.id, organizationId));
  const templates = await db().select().from(emailTemplates).where(eq(emailTemplates.organizationId, organizationId));
  const template = templates.find((item) => item.key === "envio-cobranca") ?? templates[0];
  const link = `${process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:43123"}/c/${charge.id}`;
  const body = renderTemplate(template?.body ?? "Cobrança {{Billing_link}}", {
    name: customer?.name ?? "",
    Billing_link: link,
    amount: `R$ ${charge.amount}`,
    due_date: charge.dueDate ? new Date(charge.dueDate).toLocaleDateString("pt-BR") : "",
    reference_month: String(charge.monthReference).slice(0, 7),
  });
  const sent = await mailer().send({ to: customer?.email || "", subject: renderTemplate(template?.subject ?? "Cobrança", { reference_month: String(charge.monthReference).slice(0, 7) }), body });
  await db().insert(emailLogs).values({ organizationId, to: customer?.email || "", subject: template?.subject ?? "Cobrança", body, status: sent.status, providerId: sent.id, entityType: "charge", entityId: chargeId });
  await db().update(charges).set({ sentStatus: "sent_email", sentAt: new Date() }).where(eq(charges.id, chargeId));
  if (customer) await addTimeline(organizationId, "customer", customer.id, "Cobrança enviada por e-mail", body, userId, "email");
  await logAudit(organizationId, userId, "send_email", "charge", chargeId, { to: customer?.email, org: org?.name });
  return sent;
}

export async function applyAsaasWebhook(body: { event?: string; payment?: { id?: string; externalReference?: string } }) {
  const next = body.event ? mapAsaasEvent(body.event) : null;
  if (!next || !body.payment?.id) return { ok: false };
  const [charge] = await db().select().from(charges).where(eq(charges.transactionId, body.payment.id));
  if (!charge) return { ok: false, reason: "cobranca_nao_encontrada" };
  if (next === "paid" && !isPaidStatus(charge.status)) {
    await setChargeStatus(charge.organizationId, "sistema", charge.id, "paid");
  } else if (next === "overdue" || next === "refunded" || next === "canceled" || next === "pending_payment") {
    await db().update(charges).set({ status: next, updatedAt: new Date() }).where(eq(charges.id, charge.id));
    if (shouldReverseCommission(next)) await db().update(chargeCommissions).set({ status: "estornada" }).where(eq(chargeCommissions.chargeId, charge.id));
  }
  return { ok: true };
}

export async function markOverdue(organizationId?: string) {
  const orgs = organizationId
    ? await db().select().from(organizations).where(eq(organizations.id, organizationId))
    : await db().select().from(organizations);
  let count = 0;
  for (const org of orgs) {
    const settings = settingsOf(org.settings);
    if (settings.overdueMode === "manual_only") continue;
    const rows = await db().select().from(charges).where(and(eq(charges.organizationId, org.id), isNull(charges.deletedAt), inArray(charges.status, ["pending", "pending_payment", "waiting_payment"])));
    for (const charge of rows) {
      if (charge.dueDate && charge.dueDate < todayISO()) {
        const interest = previewFineInterest({
          amount: charge.amount,
          interestPct: num((charge.breakdown as { interestPct?: number })?.interestPct),
          fineType: ((charge.breakdown as { fineType?: "fixed" | "percent" })?.fineType) ?? "percent",
          fineValue: num((charge.breakdown as { fineValue?: number })?.fineValue),
          dueDate: charge.dueDate,
          asOf: todayISO(),
        });
        await db().update(charges).set({ status: "overdue", fineInterestAmount: interest.total, updatedAt: new Date() }).where(eq(charges.id, charge.id));
        const links = await db().select().from(chargeUnits).where(eq(chargeUnits.chargeId, charge.id));
        await refreshUcStatuses(links.map((link) => link.consumerUnitId), String(charge.monthReference).slice(0, 7));
        count += 1;
      }
    }
  }
  return count;
}

export async function emitAutomation(organizationId: string, entity: string, event: string, entityId: string, ctx: Record<string, string>, userId?: string) {
  const rows = await db().select().from(automations).where(and(eq(automations.organizationId, organizationId), eq(automations.enabled, true), isNull(automations.deletedAt)));
  for (const automation of rows) {
    if (automation.triggerKind !== "evento" || automation.triggerEntity !== entity || automation.triggerEvent !== event) continue;
    const plan = planAutomation((automation.steps ?? []) as unknown as AutomationStep[], ctx);
    await executePlan(automation.id, organizationId, plan, ctx, entity, entityId, userId);
  }
}

async function executePlan(automationId: string, organizationId: string, plan: ReturnType<typeof planAutomation>, ctx: Record<string, string>, entity: string, entityId: string, userId?: string, resumeStep = 0) {
  const log: Record<string, unknown>[] = [];
  for (const action of plan.actions) {
    if (action.type === "criar_tarefa") {
      const config = action.config as { priority?: string; type?: string; note?: string; title?: string };
      const [task] = await db().insert(tasks).values({
        organizationId,
        title: config.title || config.note || "Tarefa da automação",
        type: config.type || "Email",
        note: String(config.note ?? ""),
        priority: config.priority || "LOW",
        assigneeUserId: userId,
        dueDate: new Date(),
      }).returning();
      log.push({ action: action.type, taskId: task.id });
    } else if (action.type === "enviar_email") {
      const templates = await db().select().from(emailTemplates).where(eq(emailTemplates.organizationId, organizationId));
      const template = templates.find((item) => item.key === (action.config as { templateKey?: string }).templateKey) ?? templates[0];
      const body = renderTemplate(template?.body ?? "", ctx);
      const to = ctx.email || ctx.to || "";
      if (to) {
        const sent = await mailer().send({ to, subject: template?.subject ?? "Cruz Energy", body });
        await db().insert(emailLogs).values({ organizationId, to, subject: template?.subject ?? "Cruz Energy", body, status: sent.status, providerId: sent.id, entityType: entity, entityId });
      }
      log.push({ action: action.type, to });
    } else if (action.type === "enviar_whatsapp") {
      log.push({ action: action.type, status: "stub", message: deferredIntegrations.whatsapp.message });
    } else if (action.type === "editar_campo") {
      log.push({ action: action.type, config: action.config });
    } else if (action.type === "criar_documento") {
      log.push({ action: action.type, status: "documento_interno", message: deferredIntegrations.zapsign.message });
    } else if (action.type === "criar_cliente") {
      if (ctx.installationNumber && ctx.name) {
        const existing = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, organizationId), eq(consumerUnits.numeroInstalacao, ctx.installationNumber)));
        if (!existing.length) {
          const [customer] = await db().insert(customers).values({ organizationId, name: ctx.name, email: ctx.email || null, cpf: ctx.document || null, provider: "equatorialgo" }).returning();
          const numero = ctx.installationNumber;
          await db().insert(consumerUnits).values({ organizationId, customerId: customer.id, numeroInstalacao: numero, novoNumeroInstalacao: numero.length === 15 ? numero : null, nome: ctx.name, provider: "equatorialgo", document: ctx.document || null, holder: ctx.name });
          log.push({ action: action.type, customerId: customer.id });
        } else log.push({ action: action.type, skipped: "uc_existente" });
      }
    } else if (action.type === "criar_cobranca") {
      log.push({ action: action.type, note: "Use a tela de geração para emitir com os pré-requisitos." });
    }
  }
  let resumeAt: Date | null = null;
  if (plan.status === "waiting") {
    resumeAt = new Date(Date.now() + plan.days * 86_400_000 + plan.hours * 3_600_000);
    await db().insert(jobs).values({ organizationId, type: "automation-resume", runAt: resumeAt, payload: { automationId, resumeStep: plan.resumeStep, ctx, entity, entityId } });
  }
  await db().insert(automationRuns).values({
    automationId,
    status: plan.status,
    entityType: entity,
    entityId,
    log,
    resumeAt,
    resumeStep: plan.status === "waiting" ? plan.resumeStep : resumeStep,
    context: ctx,
    finishedAt: plan.status === "waiting" ? null : new Date(),
  });
}

export async function resumeDueAutomations() {
  const due = await db().select().from(jobs).where(and(eq(jobs.type, "automation-resume"), eq(jobs.status, "pending"), lte(jobs.runAt, new Date())));
  for (const job of due) {
    const payload = job.payload as { automationId: string; resumeStep: number; ctx: Record<string, string>; entity: string; entityId: string };
    const [automation] = await db().select().from(automations).where(eq(automations.id, payload.automationId));
    if (automation) {
      const plan = planAutomation((automation.steps ?? []) as unknown as AutomationStep[], payload.ctx, payload.resumeStep);
      await executePlan(automation.id, job.organizationId || automation.organizationId, plan, payload.ctx, payload.entity, payload.entityId);
    }
    await db().update(jobs).set({ status: "done", finishedAt: new Date() }).where(eq(jobs.id, job.id));
  }
}

export async function syncPlantGeneration(organizationId: string, plantId?: string) {
  const rows = await db().select().from(plants).where(and(eq(plants.organizationId, organizationId), isNull(plants.deletedAt)));
  const targets = plantId ? rows.filter((plant) => plant.id === plantId) : rows;
  for (const plant of targets) {
    const credential = plant.credentialId ? (await db().select().from(plantCredentials).where(eq(plantCredentials.id, plant.credentialId)))[0] : null;
    const portal = solplanetPortal({
      mode: process.env.SOLPLANET_MODE || "mock",
      appKey: decryptSecret(credential?.appKeyEnc),
      appSecret: decryptSecret(credential?.appSecretEnc),
      token: decryptSecret(credential?.tokenEnc),
      plants: [{ id: plant.portalPlantId || plant.id, name: plant.name, powerKwp: num(plant.powerKwp) }],
    });
    const end = todayISO();
    const startDate = new Date(`${end}T00:00:00Z`);
    startDate.setUTCDate(startDate.getUTCDate() - 29);
    const start = startDate.toISOString().slice(0, 10);
    const month = Number(end.slice(5, 7));
    const estimate = (plant.monthlyEstimate ?? [])[month - 1] ?? 0;
    try {
      const points = await portal.fetchDaily(plant.portalPlantId || plant.id, start, end, estimate);
      for (const point of points) {
        await db().insert(plantGenerations).values({ plantId: plant.id, date: point.date, granularity: "daily", energyKwh: String(point.energyKwh), expectedKwh: String(Math.round((estimate / 30) * 10) / 10) }).onConflictDoUpdate({
          target: [plantGenerations.plantId, plantGenerations.date, plantGenerations.granularity],
          set: { energyKwh: String(point.energyKwh) },
        });
      }
      const last = points.at(-1)?.energyKwh ?? 0;
      const monthSum = points.reduce((acc, point) => acc + point.energyKwh, 0);
      const pr = performanceRatio(monthSum, estimate);
      const deviceRows = await db().select().from(devices).where(eq(devices.plantId, plant.id));
      const status = derivePlantStatus({
        hasCredential: Boolean(credential),
        credentialStatus: (credential?.status as "ativa" | "ociosa" | "sem_comunicacao" | "erro" | null) ?? null,
        devices: deviceRows.map((device) => ({ status: device.status as "online" | "offline" | "alarme" })),
      });
      await db().update(plants).set({
        status,
        production1d: String(last),
        production30d: String(monthSum.toFixed(1)),
        performanceRatioMonth: pr == null ? null : String(pr),
        generationUpdatedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(plants.id, plant.id));
      if (credential) {
        await db().update(plantCredentials).set({ lastSyncAt: new Date(), attempts: 0, status: "ativa" }).where(eq(plantCredentials.id, credential.id));
      }
      const [org] = await db().select().from(organizations).where(eq(organizations.id, organizationId));
      const message = shouldRaisePrAlert(pr, { belowPct: settingsOf(org?.settings).prBelowPct, abovePct: settingsOf(org?.settings).prAbovePct, alertZero: settingsOf(org?.settings).prAlertZero });
      if (message) {
        await db().insert(plantAlerts).values({ plantId: plant.id, type: "performance_mensal", message, thresholdPct: String(settingsOf(org?.settings).prBelowPct), direction: "menor" });
        await db().update(plants).set({ alert: true }).where(eq(plants.id, plant.id));
        await notify(organizationId, "pr_alert", `Alerta de performance · ${plant.name}`, message, `/usinas/${plant.id}`);
      }
    } catch (error) {
      if (credential) {
        const attempts = credential.attempts + 1;
        const [org] = await db().select().from(organizations).where(eq(organizations.id, organizationId));
        await db().update(plantCredentials).set({ attempts, status: nextCredentialStatus(attempts, settingsOf(org?.settings).credentialErrorAfter) }).where(eq(plantCredentials.id, credential.id));
      }
      throw error;
    }
  }
}

export async function ingestBill(input: {
  organizationId: string;
  userId?: string | null;
  source: "pdf" | "xml" | "email" | "manual";
  text?: string;
  manual?: Omit<Partial<ReturnType<typeof parseEquatorialText>>, "fineItems"> & {
    blocks?: Record<string, Record<string, number>>;
    fineItems?: Array<{ description?: string; amount?: number; value?: number }>;
  };
  fileId?: string | null;
  autoCreate?: boolean;
}) {
  const parsed = input.manual?.installationNumber
    ? {
        installationNumber: input.manual.installationNumber ?? null,
        clientNumber: input.manual.clientNumber ?? null,
        referenceMonth: input.manual.referenceMonth ?? null,
        dueDate: input.manual.dueDate ?? null,
        accountValue: input.manual.accountValue ?? null,
        publicLighting: input.manual.publicLighting ?? null,
        holder: input.manual.holder ?? null,
        document: input.manual.document ?? null,
        utility: input.manual.utility ?? "equatorialgo",
        hfp: input.manual.hfp ?? { consumptionKwh: null, compensatedKwh: null, uncompensatedKwh: null, injectionKwh: null, fullTariff: null, creditBalanceKwh: null },
        confidence: 1,
        notes: [] as string[],
        fineItems: input.manual.fineItems?.flatMap((item) => item.description && item.amount != null ? [{ description: item.description, amount: item.amount }] : []),
        interest: null,
        taxes: {},
        gdParcelValue: null,
        previousReadingDate: null,
        currentReadingDate: null,
        nextReadingDate: null,
        issueDate: null,
        barCode: null,
        fines: input.manual.blocks?.hfp?.fines ?? null,
      }
    : input.source === "xml"
      ? parseBillXml(input.text || "")
      : parseEquatorialText(input.text || "");
  if (!parsed) {
    const [bill] = await db().insert(energyBills).values({
      organizationId: input.organizationId,
      referenceMonth: `${todayISO().slice(0, 7)}-01`,
      status: 2,
      errorMessage: "Não foi possível ler o arquivo. Insira os dados manualmente.",
      source: input.source,
      fileId: input.fileId,
      createdBy: input.userId,
    }).returning();
    return bill;
  }
  if (parsed.confidence < 0.5 && input.source !== "manual") {
    const [bill] = await db().insert(energyBills).values({
      organizationId: input.organizationId,
      installationNumber: parsed.installationNumber,
      referenceMonth: parsed.referenceMonth ?? `${todayISO().slice(0, 7)}-01`,
      status: 2,
      errorMessage: parsed.notes[0] || "PDF fora do modelo suportado.",
      source: input.source,
      fileId: input.fileId,
      utilityCompany: parsed.utility || "equatorialgo",
      createdBy: input.userId,
    }).returning();
    return bill;
  }
  let [uc] = parsed.installationNumber
    ? await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, input.organizationId), eq(consumerUnits.numeroInstalacao, parsed.installationNumber), isNull(consumerUnits.deletedAt)))
    : [];
  if (!uc && parsed.installationNumber) {
    const [byNew] = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, input.organizationId), eq(consumerUnits.novoNumeroInstalacao, parsed.installationNumber), isNull(consumerUnits.deletedAt)));
    uc = byNew;
  }
  if (!uc && input.autoCreate !== false && parsed.installationNumber) {
    const [customer] = await db().insert(customers).values({
      organizationId: input.organizationId,
      name: parsed.holder || `Cliente ${parsed.installationNumber}`,
      cpf: parsed.document,
      provider: "equatorialgo",
    }).returning();
    const created = await db().insert(consumerUnits).values({
      organizationId: input.organizationId,
      customerId: customer.id,
      numeroInstalacao: parsed.installationNumber,
      nome: parsed.holder || `UC ${parsed.installationNumber}`,
      holder: parsed.holder,
      document: parsed.document,
      provider: "equatorialgo",
    }).returning();
    uc = created[0];
    await emitAutomation(input.organizationId, "fatura", "criado", "pending", {
      name: customer.name,
      installationNumber: parsed.installationNumber,
      document: parsed.document || "",
      email: "",
    }, input.userId ?? undefined);
  }
  const reference = parsed.referenceMonth ?? `${todayISO().slice(0, 7)}-01`;
  const hfp = parsed.hfp;
  const manualBlocks = input.manual?.blocks;
  const tariffBlocks = manualBlocks ?? {
    hfp: {
      consumptionKwh: hfp.consumptionKwh ?? 0,
      compensatedKwh: hfp.compensatedKwh ?? 0,
      uncompensatedKwh: hfp.uncompensatedKwh ?? 0,
      injectionKwh: hfp.injectionKwh ?? 0,
      creditBalanceKwh: hfp.creditBalanceKwh ?? 0,
      fullTariff: hfp.fullTariff ?? 0,
      ...("compensationTariff" in hfp && hfp.compensationTariff != null ? { compensationTariff: hfp.compensationTariff } : {}),
      ...("sceeTariff" in hfp && hfp.sceeTariff != null ? { sceeTariff: hfp.sceeTariff } : {}),
      ...("injectionTariff" in hfp && hfp.injectionTariff != null ? { injectionTariff: hfp.injectionTariff } : {}),
    },
  };
  let status = 1;
  let errorMessage: string | null = null;
  if (!uc) status = 4;
  else if (!uc.plantId) status = 0;
  const generatorBillMissing = uc?.plantId && !uc.unidadeGeradora
    ? !(await generatorBillExists(input.organizationId, uc.plantId, reference))
    : false;
  if (uc && generatorBillMissing && status === 1) status = 3;
  if (uc && status !== 4) {
    const previous = await db().select().from(energyBills).where(and(eq(energyBills.consumerUnitId, uc.id), lte(energyBills.referenceMonth, reference), isNull(energyBills.deletedAt))).orderBy(desc(energyBills.referenceMonth));
    const prev = previous.find((item) => String(item.referenceMonth) < reference);
    const sources = await db().select().from(energyCreditSources).where(eq(energyCreditSources.consumerUnitId, uc.id));
    let credit = hfp.compensatedKwh ?? 0;
    const surplus = num(input.manual?.blocks?.hfp?.generatorSurplusKwh);
    if (sources.length && surplus) {
      credit = sources.reduce((acc, source) => acc + creditReceivedFromRateio(surplus, num(source.percentage)), 0);
    }
    if (prev) {
      const [org] = await db().select().from(organizations).where(eq(organizations.id, input.organizationId));
      const audit = auditBill({
        previousBalance: num(prev.tariffBlocks?.hfp?.creditBalanceKwh ?? prev.previousCreditBalance),
        creditReceived: credit,
        uncompensated: num(tariffBlocks.hfp?.uncompensatedKwh),
        consumption: num(tariffBlocks.hfp?.consumptionKwh),
        compensated: num(tariffBlocks.hfp?.compensatedKwh),
        injection: num(tariffBlocks.hfp?.injectionKwh),
        actualBalance: num(tariffBlocks.hfp?.creditBalanceKwh),
        tolerance: settingsOf(org?.settings).auditToleranceKwh,
        billedDemand: tariffBlocks.hfp?.billedDemandKwh,
        contractedDemand: tariffBlocks.hfp?.contractedDemandKwh,
      });
      if (!audit.ok) {
        status = 2;
        errorMessage = audit.messages.join(" ");
      }
    }
  }
  const [bill] = await db().insert(energyBills).values({
    organizationId: input.organizationId,
    consumerUnitId: uc?.id,
    installationNumber: parsed.installationNumber,
    clientNumber: parsed.clientNumber,
    installationName: uc?.nome,
    cpfOrCnpj: parsed.document,
    referenceMonth: reference,
    status,
    errorMessage,
    utilityCompany: parsed.utility || "equatorialgo",
    generatorUnit: Boolean(uc?.unidadeGeradora),
    dueDate: parsed.dueDate,
    accountValue: String(parsed.accountValue ?? 0),
    publicLighting: String(parsed.publicLighting ?? 0),
    otherValues: String(input.manual?.blocks?.hfp?.otherValues ?? 0),
    otherValuesSpe: String(input.manual?.blocks?.hfp?.otherValuesSpe ?? 0),
    fines: String(input.manual?.blocks?.hfp?.fines ?? parsed.fines ?? 0),
    gdDiscountValue: String(input.manual?.blocks?.hfp?.gdDiscountValue ?? parsed.gdParcelValue ?? 0),
    compensatedValue: String(input.manual?.blocks?.hfp?.compensatedValue ?? 0),
    simultaneousKwh: String(input.manual?.blocks?.hfp?.simultaneousKwh ?? 0),
    tariffBlocks,
    fineItems: (input.manual?.fineItems ?? [
      ...(parsed.fineItems ?? []),
      ...(parsed.interest ? [{ description: "Juros", amount: parsed.interest }] : []),
    ]) as Record<string, unknown>[],
    taxes: Object.fromEntries(Object.entries(parsed.taxes ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === "number")),
    barCode: parsed.barCode ?? null,
    previousReadingDate: parsed.previousReadingDate ?? null,
    currentReadingDate: parsed.currentReadingDate ?? null,
    nextReadingDate: parsed.nextReadingDate ?? null,
    billingDate: parsed.issueDate ?? null,
    flagItems: input.manual?.blocks?.hfp?.hasFlag ? [{ amount: 1 }] : [],
    source: input.source,
    fileId: input.fileId,
    awaitingPlantLink: Boolean(uc && !uc.plantId),
    createdBy: input.userId,
  }).returning();
  if (uc?.plantId) await db().insert(energyBillPlants).values({ billId: bill.id, plantId: uc.plantId });
  if (uc) {
    await db().update(consumerUnits).set({ lastBillReference: reference, creditBalance: String(hfp.creditBalanceKwh ?? 0), updatedAt: new Date() }).where(eq(consumerUnits.id, uc.id));
    await applyFormulas(uc.id);
  }
  if (status === 2) await notify(input.organizationId, "bill_error", "Fatura com erro", errorMessage || "Auditoria", `/faturas/${bill.id}`);
  await dispatchWebhooks(input.organizationId, "bill.created", { id: bill.id, status }, input.userId ? { id: input.userId, name: "usuario" } : undefined);
  return bill;
}

async function generatorBillExists(organizationId: string, plantId: string, reference: string) {
  const generators = await db().select().from(consumerUnits).where(and(eq(consumerUnits.plantId, plantId), eq(consumerUnits.unidadeGeradora, true), isNull(consumerUnits.deletedAt)));
  if (!generators.length) return true;
  const bills = await db().select().from(energyBills).where(and(eq(energyBills.organizationId, organizationId), eq(energyBills.referenceMonth, reference), isNull(energyBills.deletedAt)));
  return generators.some((generator) => bills.some((bill) => bill.consumerUnitId === generator.id && bill.status === 1));
}

export async function reprocessBill(organizationId: string, billId: string) {
  const [bill] = await db().select().from(energyBills).where(eq(energyBills.id, billId));
  if (!bill) return;
  await db().update(energyBills).set({ deletedAt: new Date() }).where(eq(energyBills.id, billId));
  return ingestBill({
    organizationId,
    userId: bill.createdBy,
    source: bill.source as "manual",
    fileId: bill.fileId,
    manual: {
      installationNumber: bill.installationNumber,
      clientNumber: bill.clientNumber,
      referenceMonth: String(bill.referenceMonth),
      dueDate: bill.dueDate,
      accountValue: num(bill.accountValue),
      publicLighting: num(bill.publicLighting),
      holder: bill.installationName,
      document: bill.cpfOrCnpj,
      utility: bill.utilityCompany,
      hfp: {
        consumptionKwh: num(bill.tariffBlocks?.hfp?.consumptionKwh),
        compensatedKwh: num(bill.tariffBlocks?.hfp?.compensatedKwh),
        uncompensatedKwh: num(bill.tariffBlocks?.hfp?.uncompensatedKwh),
        injectionKwh: num(bill.tariffBlocks?.hfp?.injectionKwh),
        fullTariff: num(bill.tariffBlocks?.hfp?.fullTariff),
        creditBalanceKwh: num(bill.tariffBlocks?.hfp?.creditBalanceKwh),
      },
      blocks: bill.tariffBlocks,
      fineItems: bill.fineItems,
    },
  });
}

export async function applyFormulas(ucId: string) {
  const [uc] = await db().select().from(consumerUnits).where(eq(consumerUnits.id, ucId));
  if (!uc) return;
  const defs = await db().select().from((await import("@/db/schema")).customFieldDefinitions).where(eq((await import("@/db/schema")).customFieldDefinitions.organizationId, uc.organizationId));
  const vars = {
    avg_consumption: num(uc.avgConsumption),
    discount_percentage: num(uc.discountPercentage),
    credit_balance: num(uc.creditBalance),
    total_savings: num(uc.totalSavingsSeed),
    compensation_percentage: num(uc.compensationPercentage),
  };
  const custom = { ...(uc.customFields ?? {}) };
  for (const def of defs.filter((item) => item.entity === "consumer_unit" && item.type === "formula")) {
    const value = evaluateFormula(def.formula, vars);
    if (value == null) continue;
    custom[def.key] = String(Math.round(value * 100) / 100);
  }
  await db().update(consumerUnits).set({ customFields: custom }).where(eq(consumerUnits.id, ucId));
}

export async function buildInvestorReport(organizationId: string, plantId: string, month: string) {
  const reference = `${month.slice(0, 7)}-01`;
  const [plant] = await db().select().from(plants).where(eq(plants.id, plantId));
  const [org] = await db().select().from(organizations).where(eq(organizations.id, organizationId));
  const rules = await db().select().from(investorRuleGroups).where(eq(investorRuleGroups.organizationId, organizationId));
  const ruleRow = rules.find((rule) => rule.id === plant?.investorRuleGroupId) ?? rules.find((rule) => rule.id === org?.defaultInvestorRuleGroupId) ?? rules[0];
  if (!plant || !ruleRow) throw new Error("Usina ou regra de investidor ausente");
  const rule = investorFromRow(ruleRow);
  const ucs = await db().select().from(consumerUnits).where(and(eq(consumerUnits.plantId, plantId), isNull(consumerUnits.deletedAt)));
  const bills = await db().select().from(energyBills).where(and(eq(energyBills.referenceMonth, reference), isNull(energyBills.deletedAt)));
  const plantBills = bills.filter((bill) => ucs.some((uc) => uc.id === bill.consumerUnitId));
  const beneficiaries = ucs.filter((uc) => !uc.unidadeGeradora);
  const missing = beneficiaries.filter((uc) => !plantBills.some((bill) => bill.consumerUnitId === uc.id && bill.status === 1));
  const beneficiaryKwh = beneficiaries.reduce((acc, uc) => {
    const bill = plantBills.find((item) => item.consumerUnitId === uc.id);
    return acc + num(bill?.tariffBlocks?.hfp?.compensatedKwh) + num(bill?.tariffBlocks?.hp?.compensatedKwh);
  }, 0);
  const generator = ucs.find((uc) => uc.unidadeGeradora);
  const generatorBill = plantBills.find((bill) => bill.consumerUnitId === generator?.id);
  const injected = num(generatorBill?.tariffBlocks?.hfp?.injectionKwh);
  const generatorCompensated = num(generatorBill?.tariffBlocks?.hfp?.compensatedKwh);
  const chargeRows = await db().select().from(charges).where(and(eq(charges.plantId, plantId), eq(charges.monthReference, reference), isNull(charges.deletedAt)));
  const paid = chargeRows.filter((charge) => isPaidStatus(charge.status)).reduce((acc, charge) => acc + num(charge.amountPaid ?? charge.amount), 0);
  const billed = chargeRows.reduce((acc, charge) => acc + num(charge.amount), 0);
  const ticketRows = await db().select().from(tickets).where(and(eq(tickets.plantId, plantId), eq(tickets.showInInvestorReport, true), isNull(tickets.deletedAt)));
  const entries = ticketRows.length ? await db().select().from(financialEntries).where(inArray(financialEntries.ticketId, ticketRows.map((ticket) => ticket.id))) : [];
  const monthEntries = entries.filter((entry) => !entry.competenceMonth || String(entry.competenceMonth).slice(0, 7) === month.slice(0, 7));
  const result = calculateInvestor({
    type: rule.type,
    value: rule.value,
    deductGeneratorBill: rule.deductGeneratorBill,
    onlyRealizedRevenue: rule.onlyRealizedRevenue,
    generatorBillValue: num(generatorBill?.accountValue),
    injectedKwh: injected,
    generatorCompensatedKwh: generatorCompensated,
    beneficiaryCompensatedKwh: beneficiaryKwh,
    paidChargesTotal: paid,
    billedChargesTotal: billed,
    missingBills: missing.length > 0,
    missingBillsMode: settingsOf(org?.settings).investorMissingBills,
    entries: monthEntries.map((entry) => ({ kind: entry.kind as "despesa" | "ganho", value: num(entry.value) })),
  });
  const [report] = await db().insert(investorReports).values({
    organizationId,
    plantId,
    month: reference,
    ruleName: rule.name,
    ruleSnapshot: rule,
    billedValue: String(billed),
    amountToPay: result.blocked ? null : result.amount,
    deductedGeneratorBill: result.deduction,
    incomplete: result.incomplete,
    warnings: result.warnings,
    entries: monthEntries.map((entry) => ({ kind: entry.kind, value: entry.value, description: entry.description })),
  }).returning();
  return { report, result, missing: missing.map((uc) => uc.nome) };
}

export async function buildMonthlyReport(organizationId: string, plantId: string, month: string) {
  const reference = `${month.slice(0, 7)}-01`;
  const [plant] = await db().select().from(plants).where(eq(plants.id, plantId));
  const [org] = await db().select().from(organizations).where(eq(organizations.id, organizationId));
  const points = await db().select().from(plantGenerations).where(and(eq(plantGenerations.plantId, plantId), gte(plantGenerations.date, reference), lte(plantGenerations.date, monthEnd(reference))));
  const production = points.reduce((acc, point) => acc + num(point.energyKwh), 0);
  const ucs = await db().select().from(consumerUnits).where(and(eq(consumerUnits.plantId, plantId), isNull(consumerUnits.deletedAt)));
  const bills = await db().select().from(energyBills).where(and(eq(energyBills.referenceMonth, reference), isNull(energyBills.deletedAt)));
  const generator = ucs.find((uc) => uc.unidadeGeradora);
  const generatorBill = bills.find((bill) => bill.consumerUnitId === generator?.id);
  const injected = num(generatorBill?.tariffBlocks?.hfp?.injectionKwh);
  const simultaneous = simultaneousKwh(production, injected);
  const perUc = ucs.filter((uc) => !uc.unidadeGeradora).map((uc) => {
    const bill = bills.find((item) => item.consumerUnitId === uc.id);
    const savings = calculateSavings({
      simultaneousKwh: 0,
      fullTariff: num(bill?.tariffBlocks?.hfp?.fullTariff),
      posts: [{ compensatedKwh: num(bill?.tariffBlocks?.hfp?.compensatedKwh), compensationTariff: num(bill?.tariffBlocks?.hfp?.compensationTariff ?? bill?.tariffBlocks?.hfp?.fullTariff) }],
    });
    return { ucId: uc.id, nome: uc.nome, total: savings.total };
  });
  const genSavings = calculateSavings({
    simultaneousKwh: simultaneous,
    fullTariff: num(generatorBill?.tariffBlocks?.hfp?.fullTariff || plant?.energyPrice),
    posts: [{ compensatedKwh: num(generatorBill?.tariffBlocks?.hfp?.compensatedKwh), compensationTariff: num(generatorBill?.tariffBlocks?.hfp?.compensationTariff ?? generatorBill?.tariffBlocks?.hfp?.fullTariff) }],
  });
  const totalSavings = perUc.reduce((acc, item) => acc + Number(item.total), Number(genSavings.total));
  const settings = settingsOf(org?.settings);
  const eqs = equivalences(production, { kgCo2PerKwh: settings.kgCo2PerKwh, treesPerKwh: settings.treesPerKwh, kmAvoidedPerKwh: settings.kmAvoidedPerKwh });
  const [report] = await db().insert(monthlyReports).values({
    organizationId,
    plantId,
    month: reference,
    productionKwh: String(production.toFixed(3)),
    savingsBrl: String(totalSavings.toFixed(2)),
    equivalences: eqs,
    perUc,
  }).returning();
  return { report, simultaneous, generatorConsumption: generatorConsumptionTotal(num(generatorBill?.tariffBlocks?.hfp?.consumptionKwh), simultaneous) };
}

function monthEnd(reference: string) {
  const [year, month] = reference.slice(0, 7).split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${reference.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

export async function purgeTrash() {
  const limit = new Date(Date.now() - 30 * 86_400_000);
  const tables = [plants, customers, consumerUnits, charges, energyBills, tickets, tasks, automations];
  for (const table of tables) {
    await db().delete(table).where(and(sql`${table.deletedAt} is not null`, lte(table.deletedAt, limit)));
  }
}

export async function checkRateio(generatorUnitId: string, extraPercentage: number, mode: "warn" | "block") {
  const rows = await db().select().from(energyCreditSources).where(eq(energyCreditSources.generatorUnitId, generatorUnitId));
  const availability = rateioAvailability([...rows.map((row) => num(row.percentage)), extraPercentage]);
  const decision = rateioDecision([...rows.map((row) => num(row.percentage)), extraPercentage], mode);
  const priorities = rows.map((row) => row.priority);
  return { availability, decision, duplicatePriorities: duplicatePriorities(priorities) };
}

export async function authenticateApiKey(token: string | null) {
  if (!token) return null;
  const hash = sha256(token);
  const [key] = await db().select().from(apiKeys).where(and(eq(apiKeys.keyHash, hash), eq(apiKeys.enabled, true)));
  return key ?? null;
}

export { gte };
