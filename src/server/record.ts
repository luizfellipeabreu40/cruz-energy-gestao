"use server";

import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Secret, TOTP } from "otpauth";
import { assertMerge, customerColumn, discountChangeNote, emptyToNull, parseMonthlyEstimates, parseOptionalNumber, parseTags, suggestInboxReply } from "@/domain/forms";
import { db } from "@/db";
import {
  billingRuleGroups,
  chargeUnits,
  charges,
  commercialPolicies,
  commissionRuleGroups,
  consumerUnits,
  contracts,
  conversations,
  customerPlants,
  customers,
  deals,
  devices,
  emailLogs,
  emailTemplates,
  energyBillPlants,
  energyBills,
  investorRuleGroups,
  mailboxes,
  organizations,
  pipelinePhases,
  plants,
  tasks,
  tickets,
  timelineEvents,
  users,
} from "@/db/schema";
import { mailer } from "@/integrations/mail";
import { solplanetPortal } from "@/integrations/solplanet";
import { decryptSecret } from "@/lib/crypto";
import { readSession } from "@/lib/session";
import { settingsOf } from "@/server/map";
import { addTimeline, buildMonthlyReport, logAudit, saveUpload } from "@/server/ops";
import { renderTemplate } from "@/domain/templates";
import { todayISO } from "@/server/dates";

async function actor() {
  const session = await readSession();
  if (!session) redirect("/login");
  return session;
}

function numOrNull(value: number | null): string | null {
  return value == null ? null : String(value);
}

export async function savePlant(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id") || "");
  const image = formData.get("image");
  let photoUrl: string | undefined;
  if (image instanceof File && image.size > 0) {
    const fileId = await saveUpload(session.organizationId, image.name, Buffer.from(await image.arrayBuffer()), image.type || "image/jpeg");
    photoUrl = `/api/files/${fileId}`;
  }
  const estimates = parseMonthlyEstimates(Array.from({ length: 12 }, (_, index) => String(formData.get(`estimate_${index}`) ?? "")));
  const values = {
    name: String(formData.get("name") || "").trim(),
    tags: parseTags(String(formData.get("tags") || "")),
    street: emptyToNull(formData.get("street")),
    city: emptyToNull(formData.get("city")),
    state: emptyToNull(formData.get("state")) || "GO",
    zip: emptyToNull(formData.get("zip")),
    latitude: numOrNull(parseOptionalNumber(formData.get("latitude"))),
    longitude: numOrNull(parseOptionalNumber(formData.get("longitude"))),
    powerKwp: String(parseOptionalNumber(formData.get("powerKwp")) ?? 0),
    capex: numOrNull(parseOptionalNumber(formData.get("capex"))),
    energyPrice: numOrNull(parseOptionalNumber(formData.get("energyPrice"))),
    currency: String(formData.get("currency") || "BRL"),
    plan: String(formData.get("plan") || "spe"),
    monthlyEstimate: estimates,
    surplusPriorityEnabled: formData.get("priority") === "on",
    publicAccessEnabled: formData.get("public") === "on",
    billingRuleGroupId: emptyToNull(formData.get("billingRuleGroupId")),
    investorRuleGroupId: emptyToNull(formData.get("investorRuleGroupId")),
    commissionRuleGroupId: emptyToNull(formData.get("commissionRuleGroupId")),
    updatedAt: new Date(),
    ...(photoUrl ? { photoUrl } : {}),
  };
  if (!values.name) redirect("/usinas/nova?erro=Informe+o+nome");
  if (id) {
    await db().update(plants).set(values).where(and(eq(plants.id, id), eq(plants.organizationId, session.organizationId)));
    revalidatePath(`/usinas/${id}`);
    redirect(`/usinas/${id}`);
  }
  const [created] = await db().insert(plants).values({
    ...values,
    organizationId: session.organizationId,
    status: "aguardando_integracao",
    publicToken: formData.get("public") === "on" ? crypto.randomUUID().slice(0, 12) : null,
  }).returning();
  await logAudit(session.organizationId, session.id, "create", "plant", created.id, { name: created.name });
  revalidatePath("/usinas");
  redirect(`/usinas/${created.id}`);
}

export async function importPortalPlants() {
  const session = await actor();
  const portal = solplanetPortal({
    mode: process.env.SOLPLANET_MODE || "mock",
    plants: [{ id: "sp-importada", name: "Usina importada do portal", powerKwp: 50 }],
  });
  const remote = await portal.listPlants();
  const existing = await db().select().from(plants).where(eq(plants.organizationId, session.organizationId));
  let created = 0;
  for (const item of remote) {
    if (existing.some((plant) => plant.portalPlantId === item.id || plant.name === item.name)) continue;
    await db().insert(plants).values({
      organizationId: session.organizationId,
      name: item.name,
      powerKwp: String(item.powerKwp || 0),
      portal: "Solplanet",
      portalPlantId: item.id,
      manufacturer: "Solplanet",
      status: "aguardando_integracao",
      plan: "spe",
      currency: "BRL",
    });
    created += 1;
  }
  revalidatePath("/usinas");
  redirect(`/usinas?importadas=${created}`);
}

export async function bulkPlants(formData: FormData) {
  const session = await actor();
  const ids = formData.getAll("id").map(String);
  const action = String(formData.get("bulk") || "");
  if (!ids.length) redirect("/usinas");
  if (action === "excluir") {
    await db().update(plants).set({ deletedAt: new Date() }).where(and(eq(plants.organizationId, session.organizationId), inArray(plants.id, ids)));
  }
  if (action === "plano") {
    await db().update(plants).set({ plan: String(formData.get("plan") || "spe") }).where(and(eq(plants.organizationId, session.organizationId), inArray(plants.id, ids)));
  }
  if (action === "tag") {
    const tag = String(formData.get("tag") || "").trim();
    if (tag) {
      const rows = await db().select().from(plants).where(inArray(plants.id, ids));
      for (const plant of rows) {
        const tags = Array.from(new Set([...(plant.tags ?? []), tag]));
        await db().update(plants).set({ tags }).where(eq(plants.id, plant.id));
      }
    }
  }
  revalidatePath("/usinas");
}

export async function mergePlants(formData: FormData) {
  const session = await actor();
  const sourceId = String(formData.get("sourceId") || "");
  const targetId = String(formData.get("targetId") || "");
  const error = assertMerge(sourceId, targetId);
  if (error) redirect(`/usinas/${sourceId}?erro=${encodeURIComponent(error)}`);
  const deviceRows = await db().select().from(devices).where(eq(devices.plantId, sourceId));
  const ucRows = await db().select().from(consumerUnits).where(eq(consumerUnits.plantId, sourceId));
  const ticketRows = await db().select().from(tickets).where(eq(tickets.plantId, sourceId));
  await db().update(devices).set({ plantId: targetId }).where(eq(devices.plantId, sourceId));
  await db().update(consumerUnits).set({ plantId: targetId }).where(eq(consumerUnits.plantId, sourceId));
  await db().update(tickets).set({ plantId: targetId }).where(eq(tickets.plantId, sourceId));
  await db().update(plants).set({ mergedIntoId: targetId }).where(eq(plants.id, sourceId));
  await db().update(plants).set({ isCluster: true }).where(eq(plants.id, targetId));
  await db().insert(timelineEvents).values({
    organizationId: session.organizationId,
    entityType: "plant",
    entityId: sourceId,
    kind: "merge",
    title: "Usina mesclada",
    payload: { targetId, deviceIds: deviceRows.map((item) => item.id), ucIds: ucRows.map((item) => item.id), ticketIds: ticketRows.map((item) => item.id) },
    userId: session.id,
  });
  revalidatePath("/usinas");
  redirect(`/usinas/${targetId}`);
}

export async function undoPlantMerge(formData: FormData) {
  const session = await actor();
  const sourceId = String(formData.get("sourceId") || "");
  const [event] = await db().select().from(timelineEvents).where(and(eq(timelineEvents.entityId, sourceId), eq(timelineEvents.kind, "merge"))).orderBy(desc(timelineEvents.createdAt));
  const payload = (event?.payload ?? {}) as { targetId?: string; deviceIds?: string[]; ucIds?: string[]; ticketIds?: string[] };
  if (payload.deviceIds?.length) await db().update(devices).set({ plantId: sourceId }).where(inArray(devices.id, payload.deviceIds));
  if (payload.ucIds?.length) await db().update(consumerUnits).set({ plantId: sourceId }).where(inArray(consumerUnits.id, payload.ucIds));
  if (payload.ticketIds?.length) await db().update(tickets).set({ plantId: sourceId }).where(inArray(tickets.id, payload.ticketIds));
  await db().update(plants).set({ mergedIntoId: null }).where(eq(plants.id, sourceId));
  if (payload.targetId) {
    const still = await db().select().from(plants).where(eq(plants.mergedIntoId, payload.targetId));
    if (!still.length) await db().update(plants).set({ isCluster: false }).where(eq(plants.id, payload.targetId));
  }
  await logAudit(session.organizationId, session.id, "undo_merge", "plant", sourceId, {});
  revalidatePath("/usinas");
  redirect(`/usinas/${sourceId}`);
}

export async function mergeCustomersAction(formData: FormData) {
  const session = await actor();
  const sourceId = String(formData.get("sourceId") || "");
  const targetId = String(formData.get("targetId") || "");
  const error = assertMerge(sourceId, targetId);
  if (error) redirect(`/clientes/${sourceId}?erro=${encodeURIComponent(error)}`);
  const ucRows = await db().select().from(consumerUnits).where(eq(consumerUnits.customerId, sourceId));
  const chargeRows = await db().select().from(charges).where(eq(charges.customerId, sourceId));
  const links = await db().select().from(customerPlants).where(eq(customerPlants.customerId, sourceId));
  await db().update(consumerUnits).set({ customerId: targetId }).where(eq(consumerUnits.customerId, sourceId));
  await db().update(charges).set({ customerId: targetId }).where(eq(charges.customerId, sourceId));
  await db().update(deals).set({ customerId: targetId }).where(eq(deals.customerId, sourceId));
  await db().update(conversations).set({ customerId: targetId }).where(eq(conversations.customerId, sourceId));
  await db().update(mailboxes).set({ customerId: targetId }).where(eq(mailboxes.customerId, sourceId));
  await db().update(contracts).set({ customerId: targetId }).where(eq(contracts.customerId, sourceId));
  await db().update(tasks).set({ customerId: targetId }).where(eq(tasks.customerId, sourceId));
  for (const link of links) {
    const [exists] = await db().select().from(customerPlants).where(and(eq(customerPlants.customerId, targetId), eq(customerPlants.plantId, link.plantId)));
    if (exists) {
      await db().delete(customerPlants).where(and(eq(customerPlants.customerId, sourceId), eq(customerPlants.plantId, link.plantId)));
    } else {
      await db().update(customerPlants).set({ customerId: targetId }).where(and(eq(customerPlants.customerId, sourceId), eq(customerPlants.plantId, link.plantId)));
    }
  }
  await db().update(customers).set({ mergedIntoId: targetId, deletedAt: new Date() }).where(eq(customers.id, sourceId));
  await db().insert(timelineEvents).values({
    organizationId: session.organizationId,
    entityType: "customer",
    entityId: sourceId,
    kind: "merge",
    title: "Cliente mesclado",
    payload: { targetId, ucIds: ucRows.map((item) => item.id), chargeIds: chargeRows.map((item) => item.id), plantIds: links.map((item) => item.plantId) },
    userId: session.id,
  });
  revalidatePath("/clientes");
  redirect(`/clientes/${targetId}?mesclado=1`);
}

export async function undoCustomerMerge(formData: FormData) {
  const sourceId = String(formData.get("sourceId") || "");
  const [event] = await db().select().from(timelineEvents).where(and(eq(timelineEvents.entityId, sourceId), eq(timelineEvents.kind, "merge"))).orderBy(desc(timelineEvents.createdAt));
  const payload = (event?.payload ?? {}) as { targetId?: string; ucIds?: string[]; chargeIds?: string[]; plantIds?: string[] };
  if (payload.ucIds?.length) await db().update(consumerUnits).set({ customerId: sourceId }).where(inArray(consumerUnits.id, payload.ucIds));
  if (payload.chargeIds?.length) await db().update(charges).set({ customerId: sourceId }).where(inArray(charges.id, payload.chargeIds));
  if (payload.targetId && payload.plantIds?.length) {
    for (const plantId of payload.plantIds) {
      await db().delete(customerPlants).where(and(eq(customerPlants.customerId, payload.targetId), eq(customerPlants.plantId, plantId)));
      await db().insert(customerPlants).values({ customerId: sourceId, plantId }).onConflictDoNothing();
    }
  }
  await db().update(customers).set({ mergedIntoId: null, deletedAt: null }).where(eq(customers.id, sourceId));
  revalidatePath("/clientes");
  redirect(`/clientes/${sourceId}`);
}

export async function moveCustomerColumn(formData: FormData) {
  const id = String(formData.get("id") || "");
  const column = String(formData.get("column") || "Sem status");
  const [customer] = await db().select().from(customers).where(eq(customers.id, id));
  if (!customer) return;
  await db().update(customers).set({ customFields: { ...(customer.customFields ?? {}), quadro: column } }).where(eq(customers.id, id));
  revalidatePath("/clientes/quadro");
}

export async function saveBillingRule(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id") || "");
  const dueDays = parseOptionalNumber(formData.get("dueDays"));
  const values = {
    name: String(formData.get("name") || "").trim(),
    description: emptyToNull(formData.get("description")),
    billingKind: String(formData.get("billingKind") || "unified"),
    unifyByCustomer: formData.get("unifyByCustomer") === "on",
    dueDateType: String(formData.get("dueDateType") || "days_before"),
    dueDays: dueDays == null ? null : Math.round(dueDays),
    fixedTariffEnabled: formData.get("fixedTariffEnabled") === "on",
    fixedTariffHfp: numOrNull(parseOptionalNumber(formData.get("fixedTariffHfp"))),
    fixedTariffHp: numOrNull(parseOptionalNumber(formData.get("fixedTariffHp"))),
    interestPct: String(parseOptionalNumber(formData.get("interestPct")) ?? 0),
    fineType: String(formData.get("fineType") || "percent"),
    fineValue: String(parseOptionalNumber(formData.get("fineValue")) ?? 0),
    gd2Discount: formData.get("gd2Discount") === "on",
    generatorUnitRule: formData.get("generatorUnitRule") === "on",
    additionalCostType: String(formData.get("additionalCostType") || "none"),
    additionalCostValue: String(parseOptionalNumber(formData.get("additionalCostValue")) ?? 0),
    attachUtilityBill: formData.get("attachUtilityBill") === "on",
    pisCofinsExemption: formData.get("pisCofinsExemption") === "on",
    billOnTotalInvoiceValue: formData.get("billOnTotalInvoiceValue") === "on",
    fullTariffWithoutIcmsExemption: formData.get("fullTariffWithoutIcmsExemption") === "on",
    noDiscountDuringGrace: formData.get("noDiscountDuringGrace") === "on",
    specificTariffEnabled: formData.get("specificTariffEnabled") === "on",
    specificTariffValue: numOrNull(parseOptionalNumber(formData.get("specificTariffValue"))),
    tariffWithoutFlag: formData.get("tariffWithoutFlag") === "on",
    paymentPlatform: String(formData.get("paymentPlatform") || "ASAAS"),
    updatedAt: new Date(),
  };
  if (!values.name) redirect("/regras/cobranca/nova?erro=Informe+o+nome");
  if (id) {
    await db().update(billingRuleGroups).set(values).where(eq(billingRuleGroups.id, id));
  } else {
    await db().insert(billingRuleGroups).values({ ...values, organizationId: session.organizationId });
  }
  revalidatePath("/regras");
  redirect("/regras");
}

export async function saveInvestorRule(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id") || "");
  const values = {
    name: String(formData.get("name") || "").trim(),
    description: emptyToNull(formData.get("description")),
    type: String(formData.get("type") || "revenue_percentage"),
    value: String(parseOptionalNumber(formData.get("value")) ?? 0),
    onlyRealizedRevenue: formData.get("onlyRealizedRevenue") === "on",
    deductGeneratorBill: formData.get("deductGeneratorBill") === "on",
    grouping: String(formData.get("grouping") || "competence_month"),
    dynamicDeduction: String(formData.get("dynamicDeduction") || "not_applicable"),
    updatedAt: new Date(),
  };
  if (id) await db().update(investorRuleGroups).set(values).where(eq(investorRuleGroups.id, id));
  else await db().insert(investorRuleGroups).values({ ...values, organizationId: session.organizationId });
  revalidatePath("/regras");
  redirect("/regras");
}

export async function saveCommissionRule(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id") || "");
  const values = {
    name: String(formData.get("name") || "").trim(),
    description: emptyToNull(formData.get("description")),
    firstType: String(formData.get("firstType") || "not_applicable"),
    firstValue: String(parseOptionalNumber(formData.get("firstValue")) ?? 0),
    recurringType: String(formData.get("recurringType") || "percent"),
    recurringValue: String(parseOptionalNumber(formData.get("recurringValue")) ?? 0),
    updatedAt: new Date(),
  };
  if (id) await db().update(commissionRuleGroups).set(values).where(eq(commissionRuleGroups.id, id));
  else await db().insert(commissionRuleGroups).values({ ...values, organizationId: session.organizationId });
  revalidatePath("/regras");
  redirect("/regras");
}

export async function deleteRule(formData: FormData) {
  const kind = String(formData.get("kind") || "");
  const id = String(formData.get("id") || "");
  const table = kind === "investidor" ? investorRuleGroups : kind === "comissao" ? commissionRuleGroups : billingRuleGroups;
  await db().update(table).set({ deletedAt: new Date() }).where(eq(table.id, id));
  revalidatePath("/regras");
  redirect("/regras");
}

export async function updateUcDiscount(formData: FormData) {
  const session = await actor();
  const id = String(formData.get("id") || "");
  const [uc] = await db().select().from(consumerUnits).where(eq(consumerUnits.id, id));
  if (!uc) return;
  const next = parseOptionalNumber(formData.get("discount"));
  await db().update(consumerUnits).set({ discountPercentage: numOrNull(next), updatedAt: new Date() }).where(eq(consumerUnits.id, id));
  await addTimeline(session.organizationId, "consumer_unit", id, "Desconto alterado", discountChangeNote(uc.discountPercentage == null ? null : Number(uc.discountPercentage), next), session.id, "alteracao");
  revalidatePath(`/unidades/${id}`);
}

export async function saveBillEdits(formData: FormData) {
  const id = String(formData.get("id") || "");
  const [bill] = await db().select().from(energyBills).where(eq(energyBills.id, id));
  if (!bill) return;
  const hfp = { ...(bill.tariffBlocks?.hfp ?? {}) };
  hfp.consumptionKwh = parseOptionalNumber(formData.get("consumption")) ?? hfp.consumptionKwh;
  hfp.compensatedKwh = parseOptionalNumber(formData.get("compensated")) ?? hfp.compensatedKwh;
  hfp.injectionKwh = parseOptionalNumber(formData.get("injection")) ?? hfp.injectionKwh;
  hfp.creditBalanceKwh = parseOptionalNumber(formData.get("balance")) ?? hfp.creditBalanceKwh;
  hfp.fullTariff = parseOptionalNumber(formData.get("tariff")) ?? hfp.fullTariff;
  await db().update(energyBills).set({
    accountValue: String(parseOptionalNumber(formData.get("account")) ?? bill.accountValue),
    publicLighting: String(parseOptionalNumber(formData.get("lighting")) ?? bill.publicLighting),
    otherValues: String(parseOptionalNumber(formData.get("other")) ?? bill.otherValues),
    otherValuesSpe: String(parseOptionalNumber(formData.get("spe")) ?? bill.otherValuesSpe),
    fines: String(parseOptionalNumber(formData.get("fines")) ?? bill.fines),
    gdDiscountValue: String(parseOptionalNumber(formData.get("gd2")) ?? bill.gdDiscountValue),
    dueDate: emptyToNull(formData.get("dueDate")) ?? bill.dueDate,
    tariffBlocks: { ...bill.tariffBlocks, hfp },
    updatedAt: new Date(),
  }).where(eq(energyBills.id, id));
  revalidatePath(`/faturas/${id}`);
  redirect(`/faturas/${id}`);
}

export async function bulkBills(formData: FormData) {
  const session = await actor();
  const ids = formData.getAll("id").map(String);
  const action = String(formData.get("bulk") || "");
  if (action === "excluir") {
    await db().update(energyBills).set({ deletedAt: new Date() }).where(inArray(energyBills.id, ids));
  }
  if (action === "relacionar") {
    const plantId = String(formData.get("plantId") || "");
    for (const billId of ids) {
      await db().insert(energyBillPlants).values({ billId, plantId }).onConflictDoNothing();
      await db().update(energyBills).set({ awaitingPlantLink: false }).where(eq(energyBills.id, billId));
    }
  }
  if (action === "reprocessar") {
    const { reprocessBill } = await import("@/server/ops");
    for (const billId of ids) await reprocessBill(session.organizationId, billId);
  }
  revalidatePath("/faturas");
}

export async function saveCustomerFilter(formData: FormData) {
  const session = await actor();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, session.organizationId));
  const settings = settingsOf(org?.settings);
  const filters = [...(settings.savedCustomerFilters ?? []), { name: String(formData.get("name") || "Filtro"), q: String(formData.get("q") || "") }];
  await db().update(organizations).set({ settings: { ...settings, savedCustomerFilters: filters } }).where(eq(organizations.id, session.organizationId));
  revalidatePath("/clientes");
}

export async function saveFormula(formData: FormData) {
  const session = await actor();
  const { customFieldDefinitions } = await import("@/db/schema");
  const id = String(formData.get("id") || "");
  const formula = emptyToNull(formData.get("formula"));
  if (id) {
    await db().update(customFieldDefinitions).set({ formula }).where(eq(customFieldDefinitions.id, id));
  } else {
    await db().insert(customFieldDefinitions).values({
      organizationId: session.organizationId,
      entity: String(formData.get("entity") || "customer"),
      key: String(formData.get("key") || `campo_${Date.now()}`),
      name: String(formData.get("name") || "Campo"),
      type: String(formData.get("type") || "text"),
      formula,
      options: String(formData.get("options") || "").split(",").map((item) => item.trim()).filter(Boolean),
    });
  }
  revalidatePath("/configuracoes");
}

export async function enableTwoFactor() {
  const session = await actor();
  const secret = new Secret({ size: 20 });
  const totp = new TOTP({ issuer: "Cruz Energy", label: session.email, secret });
  await db().update(users).set({ twoFactorEnabled: true, twoFactorSecret: secret.base32 }).where(eq(users.id, session.id));
  redirect(`/configuracoes?otp=${encodeURIComponent(totp.toString())}#perfil`);
}

export async function saveDashboardCards(formData: FormData) {
  const session = await actor();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, session.organizationId));
  const settings = settingsOf(org?.settings);
  const cards = ["power", "production", "charges", "bills", "status", "alerts"];
  const dashboardCards = Object.fromEntries(cards.map((card) => [card, formData.get(card) === "on"]));
  await db().update(organizations).set({ settings: { ...settings, dashboardCards } }).where(eq(organizations.id, session.organizationId));
  revalidatePath("/painel");
  redirect("/painel");
}

export async function suggestReply(formData: FormData) {
  const id = String(formData.get("id") || "");
  const text = suggestInboxReply(String(formData.get("name") || ""), String(formData.get("subject") || ""));
  redirect(`/inbox?conversa=${id}&sugestao=${encodeURIComponent(text)}`);
}

export async function saveEmailTemplate(formData: FormData) {
  const id = String(formData.get("id") || "");
  await db().update(emailTemplates).set({ subject: String(formData.get("subject") || ""), body: String(formData.get("body") || ""), updatedAt: new Date() }).where(eq(emailTemplates.id, id));
  revalidatePath("/configuracoes");
  redirect("/configuracoes#email");
}

export async function savePolicy(formData: FormData) {
  const session = await actor();
  await db().insert(commercialPolicies).values({
    organizationId: session.organizationId,
    name: String(formData.get("name") || "Política"),
    pricingType: String(formData.get("pricingType") || "fixo"),
    fixedPrice: numOrNull(parseOptionalNumber(formData.get("fixedPrice"))),
    base: emptyToNull(formData.get("base")),
    operation: emptyToNull(formData.get("operation")),
    operand: numOrNull(parseOptionalNumber(formData.get("operand"))),
    bonusEnabled: formData.get("bonusEnabled") === "on",
    bonusType: emptyToNull(formData.get("bonusType")),
    bonusValue: numOrNull(parseOptionalNumber(formData.get("bonusValue"))),
    earlyPaymentDiscountType: emptyToNull(formData.get("earlyType")),
    earlyPaymentDiscountValue: numOrNull(parseOptionalNumber(formData.get("earlyValue"))),
  });
  revalidatePath("/negocios/politicas");
}

export async function createContract(formData: FormData) {
  const session = await actor();
  const file = formData.get("file");
  let fileUrl: string | null = null;
  if (file instanceof File && file.size > 0) {
    const fileId = await saveUpload(session.organizationId, file.name, Buffer.from(await file.arrayBuffer()), file.type || "application/pdf");
    fileUrl = `/api/files/${fileId}`;
  }
  await db().insert(contracts).values({
    organizationId: session.organizationId,
    customerId: emptyToNull(formData.get("customerId")),
    name: String(formData.get("name") || "Contrato"),
    description: emptyToNull(formData.get("description")),
    fileUrl,
    status: "pendente",
    signers: [{ name: String(formData.get("signer") || ""), email: String(formData.get("email") || "") }],
  });
  revalidatePath("/contratos");
}

export async function importDeals(formData: FormData) {
  const session = await actor();
  const file = formData.get("file");
  if (!(file instanceof File)) redirect("/negocios/importar?erro=Arquivo");
  const ExcelJS = (await import("exceljs")).default;
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Buffer.from(await file.arrayBuffer()) as never);
  const sheet = book.worksheets[0];
  const [phase] = await db().select().from(pipelinePhases).limit(1);
  if (!phase) redirect("/negocios/importar?erro=Sem+funil");
  let created = 0;
  const rejected: string[] = [];
  for (let index = 2; index <= sheet.rowCount; index += 1) {
    const name = String(sheet.getRow(index).getCell(1).text || "").trim();
    if (!name) {
      rejected.push(`Linha ${index}: sem nome`);
      continue;
    }
    await db().insert(deals).values({
      organizationId: session.organizationId,
      name,
      amount: String(sheet.getRow(index).getCell(2).text || "0"),
      pipelineId: phase.pipelineId,
      phaseId: phase.id,
      status: "OPEN",
    });
    created += 1;
  }
  redirect(`/negocios/importar?criados=${created}&rejeitados=${encodeURIComponent(rejected.join(" | "))}`);
}

export async function updateUcsFromSheet(formData: FormData) {
  const session = await actor();
  const file = formData.get("file");
  if (!(file instanceof File)) redirect("/unidades?erro=Arquivo");
  const ExcelJS = (await import("exceljs")).default;
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Buffer.from(await file.arrayBuffer()) as never);
  const sheet = book.worksheets[0];
  let updated = 0;
  const rejected: string[] = [];
  for (let index = 2; index <= sheet.rowCount; index += 1) {
    const numero = String(sheet.getRow(index).getCell(1).text || "").trim();
    if (!numero) {
      rejected.push(`Linha ${index}: sem número de instalação`);
      continue;
    }
    const [uc] = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session.organizationId), eq(consumerUnits.numeroInstalacao, numero), isNull(consumerUnits.deletedAt)));
    if (!uc) {
      rejected.push(`Linha ${index}: UC ${numero} não encontrada`);
      continue;
    }
    const discount = parseOptionalNumber(sheet.getRow(index).getCell(2).text);
    const compensation = parseOptionalNumber(sheet.getRow(index).getCell(3).text);
    await db().update(consumerUnits).set({
      discountPercentage: discount == null ? uc.discountPercentage : String(discount),
      compensationPercentage: compensation == null ? uc.compensationPercentage : String(compensation),
      nome: String(sheet.getRow(index).getCell(4).text || "").trim() || uc.nome,
    }).where(eq(consumerUnits.id, uc.id));
    updated += 1;
  }
  redirect(`/unidades?atualizadas=${updated}&rejeitadas=${encodeURIComponent(rejected.join(" | "))}`);
}

export async function sendDueMonthlyReports() {
  const today = todayISO();
  if (!today.endsWith("-01") && process.env.FORCE_MONTHLY_REPORTS !== "1") return { sent: 0, skipped: "fora do dia 1" };
  const [year, month] = today.slice(0, 7).split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  const reference = previous.toISOString().slice(0, 7);
  const orgs = await db().select().from(organizations);
  let sent = 0;
  for (const org of orgs) {
    const plantRows = await db().select().from(plants).where(and(eq(plants.organizationId, org.id), isNull(plants.deletedAt)));
    const templates = await db().select().from(emailTemplates).where(eq(emailTemplates.organizationId, org.id));
    const template = templates.find((item) => item.key === "envio-relatorio-producao");
    for (const plant of plantRows) {
      await buildMonthlyReport(org.id, plant.id, reference);
      const links = await db().select().from(customerPlants).where(eq(customerPlants.plantId, plant.id));
      for (const link of links) {
        const [customer] = await db().select().from(customers).where(eq(customers.id, link.customerId));
        if (!customer?.email || !customer.emailSendingEnabled) continue;
        const body = renderTemplate(template?.body ?? "Relatório de {{plant_name}}", { name: customer.name, plant_name: plant.name, reference_month: reference });
        const result = await mailer().send({ to: customer.email, subject: template?.subject ?? "Relatório", body });
        await db().insert(emailLogs).values({ organizationId: org.id, to: customer.email, subject: template?.subject ?? "Relatório", body, status: result.status, providerId: result.id, entityType: "plant", entityId: plant.id });
        sent += 1;
      }
    }
  }
  return { sent };
}

