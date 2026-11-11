import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizations = pgTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  tradeName: text("trade_name"),
  cnpj: text("cnpj"),
  email: text("email"),
  phone: text("phone"),
  street: text("street"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  currency: text("currency").notNull().default("BRL"),
  timezone: text("timezone").notNull().default("America/Sao_Paulo"),
  domain: text("domain"),
  senderEmail: text("sender_email"),
  plan: text("plan").notNull().default("avancado"),
  defaultBillingRuleGroupId: text("default_billing_rule_group_id"),
  defaultInvestorRuleGroupId: text("default_investor_rule_group_id"),
  defaultCommissionRuleGroupId: text("default_commission_rule_group_id"),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  ...timestamps(),
});

export const users = pgTable("users", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  phone: text("phone"),
  customerId: text("customer_id"),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorSecret: text("two_factor_secret"),
  inviteStatus: text("invite_status").notNull().default("ativo"),
  permissions: jsonb("permissions").$type<Record<string, boolean>>().notNull().default({}),
  notificationPrefs: jsonb("notification_prefs").$type<Record<string, unknown>>().notNull().default({}),
  active: boolean("active").notNull().default(true),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
}, (table) => [uniqueIndex("users_email_idx").on(table.email)]);

export const teams = pgTable("teams", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  ...timestamps(),
});

export const teamMembers = pgTable("team_members", {
  teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (table) => [uniqueIndex("team_member_idx").on(table.teamId, table.userId)]);

export const tags = pgTable("tags", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  entity: text("entity").notNull(),
  color: text("color").default("#0e7a52"),
});

export const customFieldDefinitions = pgTable("custom_field_definitions", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  entity: text("entity").notNull(),
  key: text("key").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  options: jsonb("options").$type<string[]>().notNull().default([]),
  required: boolean("required").notNull().default(false),
  formula: text("formula"),
  counterStart: integer("counter_start"),
  counterPrefix: text("counter_prefix"),
  counterPad: integer("counter_pad"),
  system: boolean("system").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const timelineEvents = pgTable("timeline_events", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  userId: text("user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("timeline_entity_idx").on(table.entityType, table.entityId)]);

export const storedFiles = pgTable("stored_files", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  path: text("path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const plantCredentials = pgTable("plant_credentials", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  portalCode: text("portal_code").notNull(),
  label: text("label").notNull(),
  accountType: text("account_type"),
  appKeyEnc: text("app_key_enc"),
  appSecretEnc: text("app_secret_enc"),
  tokenEnc: text("token_enc"),
  status: text("status").notNull().default("ativa"),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  syncIntervalMinutes: integer("sync_interval_minutes").notNull().default(60),
  ...timestamps(),
});

export const plants = pgTable("plants", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  photoUrl: text("photo_url"),
  street: text("street"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  powerKwp: numeric("power_kwp", { precision: 12, scale: 3 }).notNull().default("0"),
  capex: numeric("capex", { precision: 14, scale: 2 }),
  energyPrice: numeric("energy_price", { precision: 14, scale: 6 }),
  currency: text("currency").notNull().default("BRL"),
  azimuth: numeric("azimuth", { precision: 8, scale: 2 }),
  tilt: numeric("tilt", { precision: 8, scale: 2 }),
  timezone: text("timezone").default("America/Sao_Paulo"),
  plan: text("plan").notNull().default("spe"),
  status: text("status").notNull().default("aguardando_integracao"),
  alert: boolean("alert").notNull().default(false),
  manufacturer: text("manufacturer"),
  credentialId: text("credential_id"),
  portal: text("portal"),
  portalPlantId: text("portal_plant_id"),
  monthlyEstimate: jsonb("monthly_estimate").$type<number[]>().notNull().default([]),
  publicAccessEnabled: boolean("public_access_enabled").notNull().default(false),
  publicToken: text("public_token"),
  mergedIntoId: text("merged_into_id"),
  isCluster: boolean("is_cluster").notNull().default(false),
  generationUpdatedAt: timestamp("generation_updated_at", { withTimezone: true }),
  performanceRatioMonth: numeric("performance_ratio_month", { precision: 8, scale: 2 }),
  performanceRatioYear: numeric("performance_ratio_year", { precision: 8, scale: 2 }),
  production1d: numeric("production_1d", { precision: 14, scale: 2 }),
  production30d: numeric("production_30d", { precision: 14, scale: 2 }),
  production12m: numeric("production_12m", { precision: 14, scale: 2 }),
  surplusPriorityEnabled: boolean("surplus_priority_enabled").notNull().default(false),
  billingRuleGroupId: text("billing_rule_group_id"),
  investorRuleGroupId: text("investor_rule_group_id"),
  commissionRuleGroupId: text("commission_rule_group_id"),
  assigneeUserId: text("assignee_user_id"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const plantGenerations = pgTable("plant_generations", {
  id: id(),
  plantId: text("plant_id").notNull().references(() => plants.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  granularity: text("granularity").notNull(),
  energyKwh: numeric("energy_kwh", { precision: 14, scale: 3 }),
  expectedKwh: numeric("expected_kwh", { precision: 14, scale: 3 }),
}, (table) => [uniqueIndex("generation_unique").on(table.plantId, table.date, table.granularity)]);

export const devices = pgTable("devices", {
  id: id(),
  plantId: text("plant_id").notNull().references(() => plants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  model: text("model"),
  serial: text("serial"),
  powerKw: numeric("power_kw", { precision: 10, scale: 3 }),
  status: text("status").notNull().default("online"),
  instantPowerKw: numeric("instant_power_kw", { precision: 10, scale: 3 }),
});

export const plantAlerts = pgTable("plant_alerts", {
  id: id(),
  plantId: text("plant_id").notNull().references(() => plants.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  message: text("message").notNull(),
  thresholdPct: numeric("threshold_pct", { precision: 8, scale: 2 }),
  direction: text("direction"),
  raisedAt: timestamp("raised_at", { withTimezone: true }).notNull().defaultNow(),
  clearedAt: timestamp("cleared_at", { withTimezone: true }),
});

export const customers = pgTable("customers", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  personType: text("person_type").notNull().default("pf"),
  cpf: text("cpf"),
  cnpj: text("cnpj"),
  email: text("email"),
  secondaryEmails: jsonb("secondary_emails").$type<string[]>().notNull().default([]),
  phone: text("phone"),
  customerNumber: text("customer_number"),
  provider: text("provider"),
  invoiceUnlockPassword: text("invoice_unlock_password"),
  emailSendingEnabled: boolean("email_sending_enabled").notNull().default(true),
  whatsappSendingEnabled: boolean("whatsapp_sending_enabled").notNull().default(false),
  birthDate: date("birth_date"),
  profession: text("profession"),
  maritalStatus: text("marital_status"),
  matriculaCooperado: text("matricula_cooperado"),
  billingDay: integer("billing_day"),
  nextReading: date("next_reading"),
  separateBilling: boolean("separate_billing").notNull().default(false),
  street: text("street"),
  district: text("district"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  assigneeUserId: text("assignee_user_id"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  mergedIntoId: text("merged_into_id"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const customerPlants = pgTable("customer_plants", {
  customerId: text("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  plantId: text("plant_id").notNull().references(() => plants.id, { onDelete: "cascade" }),
}, (table) => [uniqueIndex("customer_plant_idx").on(table.customerId, table.plantId)]);

export const consumerUnits = pgTable("consumer_units", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  customerId: text("customer_id").references(() => customers.id),
  plantId: text("plant_id").references(() => plants.id),
  numeroInstalacao: text("numero_instalacao").notNull(),
  novoNumeroInstalacao: text("novo_numero_instalacao"),
  nome: text("nome").notNull(),
  unidadeGeradora: boolean("unidade_geradora").notNull().default(false),
  connectionType: integer("connection_type").notNull().default(1),
  modalidadeTarifaria: integer("modalidade_tarifaria").notNull().default(8),
  subclasse: integer("subclasse").notNull().default(1),
  category: text("category").notNull().default("energy"),
  discountPercentage: numeric("discount_percentage", { precision: 8, scale: 4 }),
  graceMonths: integer("grace_months").notNull().default(0),
  discountInGracePct: numeric("discount_in_grace_pct", { precision: 8, scale: 4 }),
  contractStart: date("contract_start"),
  contractEnd: date("contract_end"),
  contractNumber: text("contract_number"),
  totalSavingsSeed: numeric("total_savings_seed", { precision: 14, scale: 2 }).notNull().default("0"),
  recommendedPct: numeric("recommended_pct", { precision: 8, scale: 4 }),
  lastBillReference: date("last_bill_reference"),
  creditBalance: numeric("credit_balance", { precision: 14, scale: 2 }),
  avgConsumption: numeric("avg_consumption", { precision: 14, scale: 2 }),
  holder: text("holder"),
  document: text("document"),
  street: text("street"),
  district: text("district"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  provider: text("provider").notNull().default("equatorialgo"),
  compensationPercentage: numeric("compensation_percentage", { precision: 8, scale: 4 }),
  billingStatus: text("billing_status").notNull().default("sem_faturamento"),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const energyCreditSources = pgTable("energy_credit_sources", {
  id: id(),
  consumerUnitId: text("consumer_unit_id").notNull().references(() => consumerUnits.id, { onDelete: "cascade" }),
  generatorUnitId: text("generator_unit_id").notNull().references(() => consumerUnits.id),
  percentage: numeric("percentage", { precision: 8, scale: 4 }).notNull(),
  recommendedPercentage: numeric("recommended_percentage", { precision: 8, scale: 4 }),
  priority: integer("priority"),
});

export const segments = pgTable("segments", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  billingRuleGroupId: text("billing_rule_group_id"),
  priority: integer("priority").notNull().default(0),
  filters: jsonb("filters").$type<Record<string, unknown>[]>().notNull().default([]),
  ...timestamps(),
});

export const energyBills = pgTable("energy_bills", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  consumerUnitId: text("consumer_unit_id"),
  installationNumber: text("installation_number"),
  clientNumber: text("client_number"),
  installationName: text("installation_name"),
  cpfOrCnpj: text("cpf_or_cnpj"),
  referenceMonth: date("reference_month").notNull(),
  status: integer("status").notNull().default(5),
  errorMessage: text("error_message"),
  utilityCompany: text("utility_company").notNull().default("equatorialgo"),
  generatorUnit: boolean("generator_unit").notNull().default(false),
  billingDate: date("billing_date"),
  dueDate: date("due_date"),
  accountValue: numeric("account_value", { precision: 14, scale: 2 }).notNull().default("0"),
  publicLighting: numeric("public_lighting", { precision: 14, scale: 2 }).notNull().default("0"),
  otherValues: numeric("other_values", { precision: 14, scale: 2 }).notNull().default("0"),
  otherValuesSpe: numeric("other_values_spe", { precision: 14, scale: 2 }).notNull().default("0"),
  fines: numeric("fines", { precision: 14, scale: 2 }).notNull().default("0"),
  currentReadingDate: date("current_reading_date"),
  previousReadingDate: date("previous_reading_date"),
  nextReadingDate: date("next_reading_date"),
  availabilityCost: numeric("availability_cost", { precision: 14, scale: 2 }),
  savings: numeric("savings", { precision: 14, scale: 2 }),
  taxes: jsonb("taxes").$type<Record<string, number>>().notNull().default({}),
  tariffBlocks: jsonb("tariff_blocks").$type<Record<string, Record<string, number>>>().notNull().default({}),
  flagItems: jsonb("flag_items").$type<Record<string, number>[]>().notNull().default([]),
  fineItems: jsonb("fine_items").$type<Record<string, unknown>[]>().notNull().default([]),
  gdDiscountValue: numeric("gd_discount_value", { precision: 14, scale: 2 }).notNull().default("0"),
  pisCofinsOnCompensated: numeric("pis_cofins_on_compensated", { precision: 14, scale: 2 }).notNull().default("0"),
  compensatedValue: numeric("compensated_value", { precision: 14, scale: 2 }).notNull().default("0"),
  simultaneousKwh: numeric("simultaneous_kwh", { precision: 14, scale: 3 }).notNull().default("0"),
  barCode: text("bar_code"),
  source: text("source").notNull().default("manual"),
  fileId: text("file_id"),
  awaitingPlantLink: boolean("awaiting_plant_link").notNull().default(false),
  previousCreditBalance: numeric("previous_credit_balance", { precision: 14, scale: 2 }),
  generatorSurplusKwh: numeric("generator_surplus_kwh", { precision: 14, scale: 3 }),
  importedAt: timestamp("imported_at", { withTimezone: true }).defaultNow(),
  createdBy: text("created_by"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const energyBillPlants = pgTable("energy_bill_plants", {
  billId: text("bill_id").notNull().references(() => energyBills.id, { onDelete: "cascade" }),
  plantId: text("plant_id").notNull().references(() => plants.id, { onDelete: "cascade" }),
}, (table) => [uniqueIndex("bill_plant_idx").on(table.billId, table.plantId)]);

const ruleMeta = () => ({
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  description: text("description"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const billingRuleGroups = pgTable("billing_rule_groups", {
  ...ruleMeta(),
  billingKind: text("billing_kind").notNull(),
  unifyByCustomer: boolean("unify_by_customer").notNull().default(false),
  dueDateType: text("due_date_type").notNull(),
  dueDays: integer("due_days"),
  fixedTariffEnabled: boolean("fixed_tariff_enabled").notNull().default(false),
  fixedTariffHfp: numeric("fixed_tariff_hfp", { precision: 16, scale: 8 }),
  fixedTariffHp: numeric("fixed_tariff_hp", { precision: 16, scale: 8 }),
  interestPct: numeric("interest_pct", { precision: 8, scale: 4 }).notNull().default("0"),
  fineType: text("fine_type").notNull().default("percent"),
  fineValue: numeric("fine_value", { precision: 14, scale: 4 }).notNull().default("0"),
  gd2Discount: boolean("gd2_discount").notNull().default(false),
  generatorUnitRule: boolean("generator_unit_rule").notNull().default(false),
  additionalCostType: text("additional_cost_type").notNull().default("none"),
  additionalCostValue: numeric("additional_cost_value", { precision: 14, scale: 2 }).notNull().default("0"),
  attachUtilityBill: boolean("attach_utility_bill").notNull().default(false),
  pisCofinsExemption: boolean("pis_cofins_exemption").notNull().default(false),
  billOnTotalInvoiceValue: boolean("bill_on_total_invoice_value").notNull().default(false),
  fullTariffWithoutIcmsExemption: boolean("full_tariff_without_icms_exemption").notNull().default(false),
  noDiscountDuringGrace: boolean("no_discount_during_grace").notNull().default(false),
  specificTariffEnabled: boolean("specific_tariff_enabled").notNull().default(false),
  specificTariffValue: numeric("specific_tariff_value", { precision: 16, scale: 8 }),
  tariffWithoutFlag: boolean("tariff_without_flag").notNull().default(false),
  paymentPlatform: text("payment_platform").notNull().default("ASAAS"),
});

export const investorRuleGroups = pgTable("investor_rule_groups", {
  ...ruleMeta(),
  type: text("type").notNull(),
  value: numeric("value", { precision: 14, scale: 6 }).notNull(),
  onlyRealizedRevenue: boolean("only_realized_revenue").notNull().default(true),
  deductGeneratorBill: boolean("deduct_generator_bill").notNull().default(false),
  grouping: text("grouping").notNull().default("competence_month"),
  dynamicDeduction: text("dynamic_deduction").notNull().default("not_applicable"),
});

export const commissionRuleGroups = pgTable("commission_rule_groups", {
  ...ruleMeta(),
  firstType: text("first_type").notNull(),
  firstValue: numeric("first_value", { precision: 14, scale: 4 }).notNull().default("0"),
  recurringType: text("recurring_type").notNull(),
  recurringValue: numeric("recurring_value", { precision: 14, scale: 4 }).notNull().default("0"),
});

export const paymentProviderAccounts = pgTable("payment_provider_accounts", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  provider: text("provider").notNull(),
  label: text("label").notNull(),
  apiKeyEnc: text("api_key_enc"),
  pixKeyConfigured: boolean("pix_key_configured").notNull().default(false),
  isDefault: boolean("is_default").notNull().default(false),
  mode: text("mode").notNull().default("mock"),
  ...timestamps(),
});

export const charges = pgTable("charges", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  numberBilling: integer("number_billing").notNull(),
  customerId: text("customer_id").notNull(),
  plantId: text("plant_id"),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("BRL"),
  monthReference: date("month_reference").notNull(),
  dueDate: date("due_date"),
  paidDate: date("paid_date"),
  status: text("status").notNull().default("pending"),
  paymentMethod: text("payment_method"),
  documentUrl: text("document_url"),
  barCode: text("bar_code"),
  pixQrCode: text("pix_qr_code"),
  pixCopyPaste: text("pix_copy_paste"),
  description: text("description"),
  transactionId: text("transaction_id"),
  providerData: jsonb("provider_data").$type<Record<string, unknown>>().notNull().default({}),
  discountPercentage: numeric("discount_percentage", { precision: 8, scale: 4 }),
  shouldUnify: boolean("should_unify").notNull().default(false),
  fineInterestAmount: numeric("fine_interest_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  amountPaid: numeric("amount_paid", { precision: 14, scale: 2 }),
  commissionAmount: numeric("commission_amount", { precision: 14, scale: 2 }),
  commissionStatus: text("commission_status"),
  sentStatus: text("sent_status").notNull().default("not_sent"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  kind: text("kind").notNull(),
  appliedRuleGroupId: text("applied_rule_group_id"),
  appliedRuleName: text("applied_rule_name"),
  breakdown: jsonb("breakdown").$type<Record<string, unknown>>().notNull().default({}),
  attachUtilityBill: boolean("attach_utility_bill").notNull().default(false),
  customerSnapshot: jsonb("customer_snapshot").$type<Record<string, unknown>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const chargeUnits = pgTable("charge_units", {
  chargeId: text("charge_id").notNull().references(() => charges.id, { onDelete: "cascade" }),
  consumerUnitId: text("consumer_unit_id").notNull(),
  billId: text("bill_id"),
});

export const chargeCommissions = pgTable("charge_commissions", {
  id: id(),
  chargeId: text("charge_id").notNull().references(() => charges.id, { onDelete: "cascade" }),
  sellerUserId: text("seller_user_id"),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  status: text("status").notNull().default("a_pagar"),
  ruleSnapshot: jsonb("rule_snapshot").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentLinks = pgTable("payment_links", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  description: text("description"),
  value: numeric("value", { precision: 14, scale: 2 }).notNull(),
  productId: text("product_id"),
  paymentMethod: text("payment_method").notNull().default("boleto_pix"),
  kind: text("kind").notNull(),
  installments: integer("installments"),
  providerAccountId: text("provider_account_id"),
  url: text("url"),
  status: text("status").notNull().default("ativo"),
  externalId: text("external_id"),
  ...timestamps(),
});

export const serviceInvoices = pgTable("service_invoices", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  chargeId: text("charge_id"),
  status: text("status").notNull().default("nao_integrado"),
  pdfUrl: text("pdf_url"),
  xmlUrl: text("xml_url"),
  note: text("note"),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  ...timestamps(),
});

export const contracts = pgTable("contracts", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  customerId: text("customer_id"),
  dealId: text("deal_id"),
  name: text("name").notNull(),
  description: text("description"),
  fileUrl: text("file_url"),
  signers: jsonb("signers").$type<Record<string, unknown>[]>().notNull().default([]),
  status: text("status").notNull().default("pendente"),
  externalToken: text("external_token"),
  signedAt: timestamp("signed_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const companies = pgTable("companies", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  cnpj: text("cnpj"),
  corporateReason: text("corporate_reason"),
  email: text("email"),
  phone: text("phone"),
  city: text("city"),
  state: text("state"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const people = pgTable("people", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  companyId: text("company_id"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  email: text("email"),
  phone: text("phone"),
  cpf: text("cpf"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const products = pgTable("products", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  price: numeric("price", { precision: 14, scale: 2 }).notNull().default("0"),
  policyId: text("policy_id"),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const commercialPolicies = pgTable("commercial_policies", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  pricingType: text("pricing_type").notNull().default("fixo"),
  fixedPrice: numeric("fixed_price", { precision: 14, scale: 2 }),
  base: text("base"),
  operation: text("operation"),
  operand: numeric("operand", { precision: 14, scale: 4 }),
  bonusEnabled: boolean("bonus_enabled").notNull().default(false),
  bonusType: text("bonus_type"),
  bonusValue: numeric("bonus_value", { precision: 14, scale: 4 }),
  bonusMonths: integer("bonus_months"),
  earlyPaymentDiscountType: text("early_payment_discount_type"),
  earlyPaymentDiscountValue: numeric("early_payment_discount_value", { precision: 14, scale: 4 }),
  ...timestamps(),
});

export const pipelines = pgTable("pipelines", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  ...timestamps(),
});

export const pipelinePhases = pgTable("pipeline_phases", {
  id: id(),
  pipelineId: text("pipeline_id").notNull().references(() => pipelines.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull(),
});

export const deals = pgTable("deals", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull().default("0"),
  pipelineId: text("pipeline_id").notNull(),
  phaseId: text("phase_id").notNull(),
  status: text("status").notNull().default("OPEN"),
  startDate: date("start_date"),
  estimatedClosingDate: date("estimated_closing_date"),
  lossReason: text("loss_reason"),
  lossDescription: text("loss_description"),
  customerId: text("customer_id"),
  plantId: text("plant_id"),
  companyId: text("company_id"),
  personId: text("person_id"),
  assigneeUserId: text("assignee_user_id"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const dealProducts = pgTable("deal_products", {
  dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
});

export const tasks = pgTable("tasks", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  title: text("title").notNull(),
  type: text("type").notNull().default("Email"),
  note: text("note"),
  dueDate: timestamp("due_date", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  done: boolean("done").notNull().default(false),
  priority: text("priority").notNull().default("LOW"),
  dealId: text("deal_id"),
  ticketId: text("ticket_id"),
  customerId: text("customer_id"),
  assigneeUserId: text("assignee_user_id"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const ticketTypes = pgTable("ticket_types", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
});

export const tickets = pgTable("tickets", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  descriptionConclusion: text("description_conclusion"),
  status: text("status").notNull().default("aberto"),
  priority: text("priority").notNull().default("LOW"),
  type: text("type").notNull(),
  plantId: text("plant_id"),
  customerId: text("customer_id"),
  requesterUserId: text("requester_user_id"),
  assigneeUserId: text("assignee_user_id"),
  requestDate: date("request_date"),
  executionDate: date("execution_date"),
  endDate: date("end_date"),
  showInInvestorReport: boolean("show_in_investor_report").notNull().default(false),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const financialEntries = pgTable("financial_entries", {
  id: id(),
  ticketId: text("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  value: numeric("value", { precision: 14, scale: 2 }).notNull(),
  recurrence: text("recurrence").notNull().default("fixo"),
  competenceMonth: date("competence_month"),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const monthlyReports = pgTable("monthly_reports", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  plantId: text("plant_id").notNull(),
  month: date("month").notNull(),
  productionKwh: numeric("production_kwh", { precision: 14, scale: 3 }),
  savingsBrl: numeric("savings_brl", { precision: 14, scale: 2 }),
  equivalences: jsonb("equivalences").$type<Record<string, number>>().notNull().default({}),
  perUc: jsonb("per_uc").$type<Record<string, unknown>[]>().notNull().default([]),
  generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

export const investorReports = pgTable("investor_reports", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  plantId: text("plant_id").notNull(),
  month: date("month").notNull(),
  ruleName: text("rule_name"),
  ruleSnapshot: jsonb("rule_snapshot").$type<Record<string, unknown>>().notNull().default({}),
  billedValue: numeric("billed_value", { precision: 14, scale: 2 }),
  amountToPay: numeric("amount_to_pay", { precision: 14, scale: 2 }),
  deductedGeneratorBill: numeric("deducted_generator_bill", { precision: 14, scale: 2 }),
  incomplete: boolean("incomplete").notNull().default(false),
  warnings: jsonb("warnings").$type<string[]>().notNull().default([]),
  entries: jsonb("entries").$type<Record<string, unknown>[]>().notNull().default([]),
  generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow(),
});

export const emailTemplates = pgTable("email_templates", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  key: text("key").notNull(),
  name: text("name").notNull(),
  channel: text("channel").notNull().default("email"),
  subject: text("subject"),
  body: text("body").notNull(),
  ...timestamps(),
});

export const documentTemplates = pgTable("document_templates", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  body: text("body").notNull(),
  ...timestamps(),
});

export const automations = pgTable("automations", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  triggerKind: text("trigger_kind").notNull(),
  triggerEntity: text("trigger_entity"),
  triggerEvent: text("trigger_event"),
  schedule: text("schedule"),
  runOnBulk: boolean("run_on_bulk").notNull().default(false),
  steps: jsonb("steps").$type<Record<string, unknown>[]>().notNull().default([]),
  presetKey: text("preset_key"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps(),
});

export const automationRuns = pgTable("automation_runs", {
  id: id(),
  automationId: text("automation_id").notNull(),
  status: text("status").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  log: jsonb("log").$type<Record<string, unknown>[]>().notNull().default([]),
  resumeAt: timestamp("resume_at", { withTimezone: true }),
  resumeStep: integer("resume_step"),
  context: jsonb("context").$type<Record<string, string>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const conversations = pgTable("conversations", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  channel: text("channel").notNull().default("email"),
  customerId: text("customer_id"),
  subject: text("subject"),
  assigneeUserId: text("assignee_user_id"),
  aiAgentEnabled: boolean("ai_agent_enabled").notNull().default(false),
  autoReply: boolean("auto_reply").notNull().default(false),
  readReceipt: boolean("read_receipt").notNull().default(true),
  unread: boolean("unread").notNull().default(true),
  ...timestamps(),
});

export const messages = pgTable("messages", {
  id: id(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  direction: text("direction").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("sent"),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  userId: text("user_id"),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  href: text("href"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const apiKeys = pgTable("api_keys", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(),
  keyHash: text("key_hash").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhooks = pgTable("webhooks", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  events: jsonb("events").$type<string[]>().notNull().default([]),
  enabled: boolean("enabled").notNull().default(true),
  secret: text("secret").notNull(),
  ...timestamps(),
});

export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: id(),
  webhookId: text("webhook_id").notNull(),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  responseStatus: integer("response_status"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const importExportJobs = pgTable("import_export_jobs", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  direction: text("direction").notNull(),
  entity: text("entity").notNull(),
  status: text("status").notNull(),
  summary: jsonb("summary").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const mailboxes = pgTable("mailboxes", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  customerId: text("customer_id").notNull(),
  address: text("address").notNull(),
  copyTo: text("copy_to"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailLogs = pgTable("email_logs", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull(),
  providerId: text("provider_id"),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const jobs = pgTable("jobs", {
  id: id(),
  organizationId: text("organization_id"),
  type: text("type").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("pending"),
  runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const landingPages = pgTable("landing_pages", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  discountPct: numeric("discount_pct", { precision: 8, scale: 2 }).notNull().default("15"),
  pipelineId: text("pipeline_id"),
  productId: text("product_id"),
  active: boolean("active").notNull().default(true),
});

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  organizationId: text("organization_id").notNull(),
  userId: text("user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookInbox = pgTable("webhook_inbox", {
  id: id(),
  body: jsonb("body").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgSingleton = sql`true`;
