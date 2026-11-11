import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { calculateChargeGroup } from "@/domain/billing/calculate";
import { CRUZ_BILLING_GROUPS, CRUZ_COMMISSION, CRUZ_INVESTOR_GROUPS, LAW_14300_NOTICE_PLACEHOLDER } from "@/domain/cruz-rules";
import { demoGenerationSeries } from "@/domain/generation";
import { AUTOMATION_PRESETS, EMAIL_TEMPLATES } from "@/domain/templates";
import { DEFAULT_CALC_OPTIONS, type BillInput, type UcInput } from "@/domain/billing/types";
import { db, getSql } from "@/db";
import {
  automations,
  billingRuleGroups,
  chargeUnits,
  charges,
  commissionRuleGroups,
  companies,
  consumerUnits,
  conversations,
  customerPlants,
  customers,
  dealProducts,
  deals,
  devices,
  emailTemplates,
  energyBillPlants,
  energyBills,
  energyCreditSources,
  financialEntries,
  investorRuleGroups,
  landingPages,
  mailboxes,
  messages,
  notifications,
  organizations,
  paymentProviderAccounts,
  people,
  pipelinePhases,
  pipelines,
  plantAlerts,
  plantCredentials,
  plantGenerations,
  plants,
  products,
  commercialPolicies,
  customFieldDefinitions,
  segments,
  tasks,
  teamMembers,
  teams,
  ticketTypes,
  tickets,
  users,
} from "@/db/schema";

const ORG = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `22222222-2222-4222-8222-${String(n).padStart(12, "0")}`;

function cpf(base: string) {
  const nums = base.split("").map(Number);
  const digit = (factor: number) => {
    const sum = nums.reduce((acc, value) => acc + value * factor--, 0);
    const mod = (sum * 10) % 11;
    const next = mod === 10 ? 0 : mod;
    nums.push(next);
    return next;
  };
  digit(10);
  digit(11);
  const digits = nums.join("");
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

const DOC = {
  maria: cpf("529982247"),
  beta: "11.444.777/0001-61",
  gama: cpf("390533447"),
  ana: cpf("153509460"),
  helena: cpf("111444777"),
  spe: "45.997.418/0001-53",
};

function block(compensated: number, consumption: number, extra: Partial<BillInput["blocks"][number]> = {}): BillInput["blocks"] {
  return [{
    post: "hfp",
    consumptionKwh: consumption,
    compensatedKwh: compensated,
    uncompensatedKwh: Math.max(0, consumption - compensated),
    injectionKwh: 0,
    creditBalanceKwh: 40,
    fullTariff: 0.95,
    ...extra,
  }];
}

async function main() {
  const database = db();
  await getSql()`
    DO $$ DECLARE r RECORD; BEGIN
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'TRUNCATE TABLE ' || quote_ident(r.tablename) || ' CASCADE';
      END LOOP;
    END $$;
  `;
  const passwordHash = bcrypt.hashSync("cruz-demo", 8);
  await database.insert(organizations).values({
    id: ORG,
    name: "Cruz Energy",
    tradeName: "Cruz Energy Geração Compartilhada",
    cnpj: "45.997.418/0001-53",
    email: "contato@cruzenergy.com.br",
    phone: "(62) 3333-0101",
    street: "Avenida Demonstração, 1500",
    city: "Goiânia",
    state: "GO",
    zip: "74000-000",
    domain: "cruzenergy.com.br",
    senderEmail: "contato@cruzenergy.com.br",
    plan: "avancado",
    defaultBillingRuleGroupId: id(41),
    defaultInvestorRuleGroupId: id(51),
    defaultCommissionRuleGroupId: id(53),
    settings: {
      prBelowPct: 80,
      prAbovePct: null,
      prAlertZero: true,
      prAlertEveryDays: 7,
      overdueMode: "daily_after_due",
      rateioMode: "warn",
      investorMissingBills: "warn",
      auditToleranceKwh: 0.01,
      avgConsumptionMonths: 12,
      autoCaptureEnabled: true,
      law14300Notice: "",
      law14300Placeholder: LAW_14300_NOTICE_PLACEHOLDER,
      kgCo2PerKwh: 0.075,
      treesPerKwh: 0.0005,
      kmAvoidedPerKwh: 4,
      credentialErrorAfter: 5,
      earlyPaymentDiscountEnabled: false,
    },
  });

  await database.insert(users).values([
    { id: id(2), organizationId: ORG, name: "Marina Owner Demonstração", email: "marina.owner@cruzenergy.demo", passwordHash, role: "owner", phone: "62911110001", permissions: {}, notificationPrefs: { email: true } },
    { id: id(3), organizationId: ORG, name: "Carlos Admin Demonstração", email: "carlos.admin@cruzenergy.demo", passwordHash, role: "admin", phone: "62911110002", permissions: {} },
    { id: id(4), organizationId: ORG, name: "Ana Membro Demonstração", email: "ana.membro@cruzenergy.demo", passwordHash, role: "membro", phone: "62911110003", permissions: { manageUsers: false, manageRules: false, restrictDealsByAssignee: false, restrictPlantsByAssignee: false, viewFinancials: true, viewDocuments: true, manageCharges: true, exportData: true, restrictPaymentLinks: false } },
    { id: id(5), organizationId: ORG, name: "Maria Demonstração Alfa", email: "cliente.alfa@cruzenergy.demo", passwordHash, role: "cliente", customerId: id(21), phone: "62922220001", permissions: {} },
  ]);
  await database.insert(teams).values({ id: id(6), organizationId: ORG, name: "Operação Goiás" });
  await database.insert(teamMembers).values({ teamId: id(6), userId: id(4) });

  await database.insert(billingRuleGroups).values(CRUZ_BILLING_GROUPS.map((group, index) => ({
    id: id(41 + index),
    organizationId: ORG,
    name: group.name,
    description: group.name === "Boleto único" ? "Padrão da organização" : group.attachUtilityBill ? "Anexa a primeira página da fatura da concessionária" : null,
    billingKind: group.billingKind,
    dueDateType: group.dueDateType,
    dueDays: group.dueDays,
    fixedTariffEnabled: group.fixedTariffEnabled,
    fixedTariffHfp: String(group.fixedTariffHfp),
    interestPct: String(group.interestPct),
    fineType: group.fineType,
    fineValue: String(group.fineValue),
    gd2Discount: group.gd2Discount,
    generatorUnitRule: group.generatorUnitRule,
    additionalCostType: group.additionalCostType,
    additionalCostValue: String(group.additionalCostValue),
    attachUtilityBill: group.attachUtilityBill,
    paymentPlatform: group.paymentPlatform,
  })));
  await database.insert(investorRuleGroups).values(CRUZ_INVESTOR_GROUPS.map((group, index) => ({
    id: id(51 + index),
    organizationId: ORG,
    name: group.name,
    type: group.type,
    value: String(group.value),
    onlyRealizedRevenue: group.onlyRealizedRevenue,
    deductGeneratorBill: group.deductGeneratorBill,
    grouping: group.grouping,
    dynamicDeduction: group.dynamicDeduction,
  })));
  await database.insert(commissionRuleGroups).values({
    id: id(53),
    organizationId: ORG,
    name: CRUZ_COMMISSION.name,
    firstType: CRUZ_COMMISSION.firstType,
    firstValue: "0",
    recurringType: CRUZ_COMMISSION.recurringType,
    recurringValue: String(CRUZ_COMMISSION.recurringValue),
  });

  await database.insert(plantCredentials).values({
    id: id(10),
    organizationId: ORG,
    portalCode: "solplanet",
    label: "Solplanet · conta demonstração",
    accountType: "instalador",
    status: "ativa",
    lastSyncAt: new Date(),
    syncIntervalMinutes: 60,
  });

  const estimate = [5200, 5100, 5400, 5000, 4800, 4600, 4900, 5600, 5800, 6000, 5900, 5700];
  await database.insert(plants).values([
    { id: id(11), organizationId: ORG, name: "Usina Sol Nascente", city: "Goiânia", state: "GO", street: "Estrada do Sol, km 4", zip: "74300-000", latitude: "-16.686900", longitude: "-49.264800", powerKwp: "320.000", capex: "980000.00", energyPrice: "1.173556", plan: "spe", status: "normal", manufacturer: "Solplanet", credentialId: id(10), portal: "Solplanet", portalPlantId: "sp-sol", monthlyEstimate: estimate, publicAccessEnabled: true, publicToken: "sol-nascente-demo", performanceRatioMonth: "92.00", performanceRatioYear: "124.06", production1d: "195.72", production30d: "4391.31", production12m: "45260.02", billingRuleGroupId: id(41), investorRuleGroupId: id(52), commissionRuleGroupId: id(53), assigneeUserId: id(4), tags: ["SPE", "Goiânia"] },
    { id: id(12), organizationId: ORG, name: "Usina Buriti", city: "Anápolis", state: "GO", street: "Rodovia Demonstração, 200", latitude: "-16.328500", longitude: "-48.953400", powerKwp: "180.000", capex: "540000.00", energyPrice: "1.173556", plan: "spe", status: "parcialmente_offline", alert: true, manufacturer: "Solplanet", credentialId: id(10), portal: "Solplanet", portalPlantId: "sp-buriti", monthlyEstimate: estimate.map((value) => Math.round(value * 0.6)), performanceRatioMonth: "36.00", production1d: "60.0", production30d: "1800.0", billingRuleGroupId: id(45), investorRuleGroupId: id(51), commissionRuleGroupId: id(53), assigneeUserId: id(4), tags: ["SPE"] },
    { id: id(13), organizationId: ORG, name: "Usina Serra Dourada", city: "Rio Verde", state: "GO", street: "Zona rural demonstração", latitude: "-17.797600", longitude: "-50.927000", powerKwp: "75.000", energyPrice: "0.950000", plan: "pro", status: "aguardando_integracao", monthlyEstimate: [], assigneeUserId: id(3), tags: ["Sem portal"] },
  ]);
  await database.insert(devices).values([
    { plantId: id(11), name: "Inversor 01", model: "ASW 25K", serial: "SN-DEMO-01", powerKw: "25", status: "online", instantPowerKw: "14.2" },
    { plantId: id(11), name: "Inversor 02", model: "ASW 25K", serial: "SN-DEMO-02", powerKw: "25", status: "online", instantPowerKw: "13.4" },
    { plantId: id(12), name: "Inversor 01", model: "ASW 15K", serial: "SN-DEMO-03", powerKw: "15", status: "online", instantPowerKw: "6.1" },
    { plantId: id(12), name: "Inversor 02", model: "ASW 15K", serial: "SN-DEMO-04", powerKw: "15", status: "offline", instantPowerKw: "0" },
  ]);
  const generationRows = [
    ...demoGenerationSeries().map((point) => ({ plantId: id(11), date: point.date, granularity: "daily", energyKwh: point.energyKwh.toFixed(2), expectedKwh: "160.00" })),
    ...Array.from({ length: 30 }, (_, day) => {
      const date = new Date(Date.parse("2026-10-12T00:00:00Z") + day * 86_400_000).toISOString().slice(0, 10);
      return { plantId: id(12), date, granularity: "daily", energyKwh: "60.0", expectedKwh: "100.0" };
    }),
  ];
  await database.insert(plantGenerations).values(generationRows);
  await database.insert(plantAlerts).values({ plantId: id(12), type: "performance_mensal", message: "PR mensal menor que 80%", thresholdPct: "80", direction: "menor" });

  await database.insert(customers).values([
    { id: id(21), organizationId: ORG, name: "Maria Demonstração Alfa", personType: "pf", cpf: DOC.maria, email: "maria.alfa@demo.local", phone: "62922220001", customerNumber: "9001001", provider: "equatorialgo", city: "Goiânia", state: "GO", street: "Rua das Acácias, 120", district: "Setor Demonstração", zip: "74010-000", assigneeUserId: id(4), profession: "Professora", maritalStatus: "Casado(a)", matriculaCooperado: "C-1001", billingDay: 10, separateBilling: false, birthDate: "1988-04-12" },
    { id: id(22), organizationId: ORG, name: "Comercial Beta Demonstração Ltda", personType: "pj", cnpj: DOC.beta, email: "financeiro@beta.demo", phone: "62933330002", customerNumber: "9001002", provider: "equatorialgo", city: "Goiânia", state: "GO", street: "Avenida Comercial, 800", assigneeUserId: id(4), separateBilling: false },
    { id: id(23), organizationId: ORG, name: "José Demonstração Gama", personType: "pf", cpf: DOC.gama, email: "jose.gama@demo.local", phone: "62944440003", customerNumber: "9001003", provider: "equatorialgo", city: "Goiânia", state: "GO", assigneeUserId: id(4), separateBilling: false },
    { id: id(24), organizationId: ORG, name: "Ana Demonstração Delta", personType: "pf", cpf: DOC.ana, email: "ana.delta@demo.local", phone: "62955550004", customerNumber: "9002001", provider: "equatorialgo", city: "Anápolis", state: "GO", assigneeUserId: id(4), separateBilling: false },
    { id: id(25), organizationId: ORG, name: "Helena Demonstração", personType: "pf", cpf: DOC.helena, email: "helena@demo.local", phone: "62966660005", customerNumber: "9001005", provider: "equatorialgo", city: "Goiânia", state: "GO", assigneeUserId: id(4), separateBilling: true },
    { id: id(26), organizationId: ORG, name: "SPE Sol Nascente Demonstração", personType: "pj", cnpj: DOC.spe, email: "spe.sol@demo.local", phone: "62977770006", provider: "equatorialgo", city: "Goiânia", state: "GO", assigneeUserId: id(3) },
  ]);
  await database.insert(customerPlants).values([
    { customerId: id(21), plantId: id(11) },
    { customerId: id(22), plantId: id(11) },
    { customerId: id(23), plantId: id(11) },
    { customerId: id(25), plantId: id(11) },
    { customerId: id(26), plantId: id(11) },
    { customerId: id(24), plantId: id(12) },
  ]);

  const ucBase = { organizationId: ORG, connectionType: 1, modalidadeTarifaria: 8, subclasse: 1, category: "energy", provider: "equatorialgo", state: "GO" };
  await database.insert(consumerUnits).values([
    { ...ucBase, id: id(31), customerId: id(26), plantId: id(11), numeroInstalacao: "100100100", nome: "UG Sol Nascente", unidadeGeradora: true, connectionType: 3, discountPercentage: "10", compensationPercentage: "100", contractStart: "2024-01-01", graceMonths: 0, holder: "SPE Sol Nascente Demonstração", document: DOC.spe, city: "Goiânia", avgConsumption: "400", billingStatus: "sem_faturamento" },
    { ...ucBase, id: id(32), customerId: id(21), plantId: id(11), numeroInstalacao: "200200201", nome: "Residência Alfa 1", discountPercentage: "15", compensationPercentage: "35", contractStart: "2024-03-01", graceMonths: 0, holder: "Maria Demonstração Alfa", document: DOC.maria, city: "Goiânia", avgConsumption: "320", billingStatus: "nao_emitida" },
    { ...ucBase, id: id(33), customerId: id(21), plantId: id(11), numeroInstalacao: "200200202", nome: "Residência Alfa 2", discountPercentage: "15", compensationPercentage: "20", contractStart: "2024-03-01", graceMonths: 0, holder: "Maria Demonstração Alfa", document: DOC.maria, city: "Goiânia", avgConsumption: "180", billingStatus: "nao_emitida", connectionType: 2 },
    { ...ucBase, id: id(34), customerId: id(22), plantId: id(11), numeroInstalacao: "200200203", nome: "Loja Beta", discountPercentage: "15", compensationPercentage: "20", contractStart: "2024-02-01", graceMonths: 0, holder: "Comercial Beta Demonstração Ltda", document: DOC.beta, city: "Goiânia", avgConsumption: "900", billingStatus: "aguardando", connectionType: 3 },
    { ...ucBase, id: id(35), customerId: id(23), plantId: id(11), numeroInstalacao: "200200204", nome: "Casa Gama", discountPercentage: "12", compensationPercentage: "15", contractStart: "2024-05-01", graceMonths: 0, holder: "José Demonstração Gama", document: DOC.gama, city: "Goiânia", avgConsumption: "250", billingStatus: "vencido" },
    { ...ucBase, id: id(36), customerId: id(25), plantId: id(11), numeroInstalacao: "200200205", nome: "Casa Helena", discountPercentage: "10", compensationPercentage: "10", contractStart: "2025-01-01", graceMonths: 0, holder: "Helena Demonstração", document: DOC.helena, city: "Goiânia", avgConsumption: "210", billingStatus: "nao_emitida" },
    { ...ucBase, id: id(37), customerId: id(24), plantId: id(12), numeroInstalacao: "300300301", nome: "UG Buriti", unidadeGeradora: true, connectionType: 3, discountPercentage: "0", compensationPercentage: "100", contractStart: "2024-06-01", holder: "Ana Demonstração Delta", document: DOC.ana, city: "Anápolis", billingStatus: "sem_faturamento" },
    { ...ucBase, id: id(38), customerId: id(24), plantId: id(12), numeroInstalacao: "300300302", nome: "Casa Delta", discountPercentage: "18", discountInGracePct: "5", compensationPercentage: "40", contractStart: "2026-09-01", graceMonths: 3, holder: "Ana Demonstração Delta", document: DOC.ana, city: "Anápolis", avgConsumption: "280", billingStatus: "nao_emitida" },
  ]);
  await database.insert(energyCreditSources).values([
    { consumerUnitId: id(32), generatorUnitId: id(31), percentage: "35", recommendedPercentage: "35" },
    { consumerUnitId: id(33), generatorUnitId: id(31), percentage: "20", recommendedPercentage: "20" },
    { consumerUnitId: id(34), generatorUnitId: id(31), percentage: "20", recommendedPercentage: "18" },
    { consumerUnitId: id(35), generatorUnitId: id(31), percentage: "15", recommendedPercentage: "15" },
    { consumerUnitId: id(36), generatorUnitId: id(31), percentage: "10", recommendedPercentage: "12" },
    { consumerUnitId: id(31), generatorUnitId: id(31), percentage: "100", recommendedPercentage: "100" },
    { consumerUnitId: id(38), generatorUnitId: id(37), percentage: "40", recommendedPercentage: "40", priority: 1 },
  ]);

  const betaBill: BillInput = {
    accountValue: 186.22,
    publicLighting: 18.5,
    otherValues: 0,
    fines: 0,
    otherValuesSpe: 0,
    gd2DiscountValue: 28.4,
    pisCofinsOnCompensated: 4.2,
    compensatedValue: 90,
    dueDate: "2026-11-20",
    referenceMonth: "2026-10-01",
    generatorUnit: false,
    simultaneousKwh: 0,
    hasFlagItems: true,
    blocks: block(450, 320),
  };
  const betaUc: UcInput = { id: id(34), numeroInstalacao: "200200203", nome: "Loja Beta", discountPercentage: 15, discountInGracePct: null, compensationPercentage: 20, contractStart: "2024-02-01", graceMonths: 0, unidadeGeradora: false };
  const draft = calculateChargeGroup(CRUZ_BILLING_GROUPS[0], [{ uc: betaUc, bill: betaBill }], { ...DEFAULT_CALC_OPTIONS, generatedOn: "2026-11-10" });

  async function bill(values: Record<string, unknown>) {
    await database.insert(energyBills).values(values as never);
  }
  await bill({ id: id(71), organizationId: ORG, consumerUnitId: id(34), installationNumber: "200200203", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", dueDate: "2026-11-20", accountValue: "186.22", publicLighting: "18.50", gdDiscountValue: "28.40", compensatedValue: "90.00", pisCofinsOnCompensated: "4.20", tariffBlocks: { hfp: betaBill.blocks[0] }, flagItems: [{ amount: 1 }], source: "manual", taxes: { pis: 1.2, cofins: 5.4, icms: 0, icmsLiminar: 0 } });
  await bill({ id: id(72), organizationId: ORG, consumerUnitId: id(32), installationNumber: "200200201", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", dueDate: "2026-11-18", accountValue: "142.10", publicLighting: "15.00", gdDiscountValue: "21.00", compensatedValue: "70.00", tariffBlocks: { hfp: block(400, 280)[0] }, source: "pdf" });
  await bill({ id: id(73), organizationId: ORG, consumerUnitId: id(33), installationNumber: "200200202", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", dueDate: "2026-11-18", accountValue: "88.40", publicLighting: "12.00", gdDiscountValue: "9.50", compensatedValue: "40.00", tariffBlocks: { hfp: block(180, 160)[0] }, source: "manual" });
  await bill({ id: id(74), organizationId: ORG, consumerUnitId: id(35), installationNumber: "200200204", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", dueDate: "2026-11-15", accountValue: "76.00", publicLighting: "11.20", gdDiscountValue: "8.00", compensatedValue: "30.00", tariffBlocks: { hfp: block(220, 200)[0] }, source: "manual" });
  await bill({ id: id(75), organizationId: ORG, consumerUnitId: id(36), installationNumber: "200200205", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", dueDate: "2026-11-21", accountValue: "64.00", publicLighting: "10.00", gdDiscountValue: "4.00", compensatedValue: "18.00", tariffBlocks: { hfp: block(90, 120)[0] }, source: "xml" });
  await bill({ id: id(76), organizationId: ORG, consumerUnitId: id(31), installationNumber: "100100100", installationName: "UG Sol Nascente", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", generatorUnit: true, dueDate: "2026-11-12", accountValue: "410.15", publicLighting: "0", tariffBlocks: { hfp: { ...block(70, 400)[0], injectionKwh: 8200, consumptionKwh: 400, compensatedKwh: 70 } }, simultaneousKwh: "300", source: "manual" });
  await bill({ id: id(77), organizationId: ORG, consumerUnitId: id(38), installationNumber: "300300302", referenceMonth: "2026-10-01", status: 1, utilityCompany: "equatorialgo", dueDate: "2026-11-22", accountValue: "95.00", publicLighting: "13.40", gdDiscountValue: "10.00", tariffBlocks: { hfp: block(200, 240)[0] }, source: "manual" });
  await bill({ id: id(78), organizationId: ORG, consumerUnitId: id(35), installationNumber: "200200204", referenceMonth: "2026-08-01", status: 2, utilityCompany: "equatorialgo", dueDate: "2026-09-10", accountValue: "70.00", errorMessage: "Saldo crédito esperado 546,95 kWh, mas fatura apresenta 439,88 kWh", tariffBlocks: { hfp: block(183.08, 205)[0] }, source: "pdf" });
  await database.insert(energyBillPlants).values([id(71), id(72), id(73), id(74), id(75), id(76), id(78)].map((billId) => ({ billId, plantId: id(11) })));
  await database.insert(energyBillPlants).values({ billId: id(77), plantId: id(12) });

  await database.insert(paymentProviderAccounts).values({ id: id(60), organizationId: ORG, provider: "asaas", label: "Asaas demonstração", pixKeyConfigured: true, isDefault: true, mode: "mock" });

  await database.insert(charges).values([
    { id: id(81), organizationId: ORG, numberBilling: 1001, customerId: id(22), plantId: id(11), amount: draft.total, monthReference: "2026-10-01", dueDate: draft.dueDate, status: "pending_payment", paymentMethod: "boleto_pix", barCode: "23793.38128 60000.000003 00000.000400 1 84340000060670", pixCopyPaste: "00020126580014BR.GOV.BCB.PIX0136pay_mock_beta520400005303986540606.705802BR5913CRUZ ENERGY6008GOIANIA62070503***6304MOCK", transactionId: "pay_mock_beta_outubro", kind: "cobranca", appliedRuleGroupId: id(41), appliedRuleName: "Boleto único", shouldUnify: true, discountPercentage: "15", attachUtilityBill: false, breakdown: draft, customerSnapshot: { name: "Comercial Beta Demonstração Ltda", document: DOC.beta }, documentUrl: "https://sandbox.asaas.local/b/pay_mock_beta_outubro", providerData: { provider: "asaas", mode: "mock" } },
    { id: id(82), organizationId: ORG, numberBilling: 1000, customerId: id(22), plantId: id(11), amount: "400.00", amountPaid: "400.00", monthReference: "2026-09-01", dueDate: "2026-10-18", paidDate: "2026-10-16", status: "paid", kind: "cobranca", appliedRuleName: "Boleto único", commissionAmount: "0.00", commissionStatus: "nao_se_aplica", customerSnapshot: { name: "Comercial Beta Demonstração Ltda" }, breakdown: { total: "400.00", lines: [] } },
    { id: id(83), organizationId: ORG, numberBilling: 998, customerId: id(23), plantId: id(11), amount: "250.00", monthReference: "2026-08-01", dueDate: "2026-09-20", status: "overdue", kind: "cobranca", appliedRuleName: "Boleto único", fineInterestAmount: "7.50", customerSnapshot: { name: "José Demonstração Gama" }, breakdown: { total: "250.00", lines: [] } },
  ]);
  await database.insert(chargeUnits).values([
    { chargeId: id(81), consumerUnitId: id(34), billId: id(71) },
    { chargeId: id(82), consumerUnitId: id(34), billId: null },
    { chargeId: id(83), consumerUnitId: id(35), billId: null },
  ]);

  await database.insert(segments).values({ id: id(90), organizationId: ORG, name: "Boleto separado", billingRuleGroupId: id(43), priority: 10, filters: [{ field: "separateBilling", op: "eq", value: "true" }] });
  await database.insert(mailboxes).values({ organizationId: ORG, customerId: id(21), address: "faturas+maria.alfa@inbound.cruzenergy.demo", copyTo: "arquivo@cruzenergy.demo" });
  await database.insert(emailTemplates).values(EMAIL_TEMPLATES.map((template) => ({ organizationId: ORG, key: template.key, name: template.name, channel: "email", subject: template.subject, body: template.body })));

  const pipelineOm = id(91);
  const pipelineLeads = id(92);
  await database.insert(pipelines).values([
    { id: pipelineOm, organizationId: ORG, name: "Funil de O&M" },
    { id: pipelineLeads, organizationId: ORG, name: "Leads Landing Page" },
  ]);
  await database.insert(pipelinePhases).values([
    { id: id(93), pipelineId: pipelineOm, name: "Entrada", sortOrder: 1 },
    { id: id(94), pipelineId: pipelineOm, name: "Diagnóstico", sortOrder: 2 },
    { id: id(95), pipelineId: pipelineOm, name: "Execução", sortOrder: 3 },
    { id: id(96), pipelineId: pipelineOm, name: "Concluído", sortOrder: 4 },
    { id: id(97), pipelineId: pipelineLeads, name: "Novo lead", sortOrder: 1 },
  ]);
  await database.insert(commercialPolicies).values({ id: id(98), organizationId: ORG, name: "Desconto sobre consumo médio", pricingType: "formula", base: "avg_consumption", operation: "mul", operand: "0.85" });
  await database.insert(products).values({ id: id(99), organizationId: ORG, name: "Assinatura de energia", description: "Participação na geração compartilhada", price: "0.00", policyId: id(98) });
  await database.insert(companies).values({ id: id(100), organizationId: ORG, name: "Oficina Solar Demonstração", cnpj: "22.333.444/0001-55", city: "Goiânia", state: "GO", email: "oficina@demo.local" });
  await database.insert(people).values({ id: id(101), organizationId: ORG, companyId: id(100), firstName: "Paulo", lastName: "Demonstração", email: "paulo@demo.local", phone: "62988880008" });
  await database.insert(deals).values([
    { id: id(102), organizationId: ORG, name: "Troca de string — Sol Nascente", amount: "1800.00", pipelineId: pipelineOm, phaseId: id(94), status: "OPEN", customerId: id(26), plantId: id(11), assigneeUserId: id(4), startDate: "2026-11-02" },
    { id: id(103), organizationId: ORG, name: "Visita preventiva Buriti", amount: "0.00", pipelineId: pipelineOm, phaseId: id(93), status: "OPEN", plantId: id(12), assigneeUserId: id(4) },
    { id: id(104), organizationId: ORG, name: "Lead site — família demonstração", amount: "0.00", pipelineId: pipelineLeads, phaseId: id(97), status: "OPEN", assigneeUserId: id(3) },
  ]);
  await database.insert(dealProducts).values({ dealId: id(102), productId: id(99), quantity: 1 });
  await database.insert(tasks).values({ id: id(105), organizationId: ORG, title: "Entrar em contato com o cliente por email", type: "Email", note: "Automação de exemplo já executada na demonstração.", priority: "LOW", assigneeUserId: id(4), customerId: id(21), dueDate: new Date("2026-11-12T15:00:00Z") });
  await database.insert(ticketTypes).values(["Troca de módulo", "Manutenção preventiva", "Troca de inversor"].map((name) => ({ organizationId: ORG, name })));
  await database.insert(tickets).values({ id: id(106), organizationId: ORG, title: "Módulo com microfissura na fileira 2", description: "Chamado de demonstração na Usina Sol Nascente.", status: "em_andamento", priority: "MEDIUM", type: "Troca de módulo", plantId: id(11), customerId: id(26), assigneeUserId: id(4), requestDate: "2026-11-03", showInInvestorReport: true });
  await database.insert(financialEntries).values({ ticketId: id(106), kind: "despesa", value: "640.00", recurrence: "fixo", competenceMonth: "2026-10-01", description: "Módulo de reposição (demonstração)" });

  await database.insert(automations).values([
    { id: id(110), organizationId: ORG, name: "Teste", enabled: true, triggerKind: "evento", triggerEntity: "negocio", triggerEvent: "criado", steps: [{ kind: "acao", action: "criar_tarefa", config: { priority: "LOW", type: "Email", note: "Entrar em contato com o cliente por email." } }] },
    { id: id(111), organizationId: ORG, name: "Criação automática de clientes", enabled: true, triggerKind: "evento", triggerEntity: "fatura", triggerEvent: "criado", runOnBulk: true, steps: [{ kind: "acao", action: "criar_cliente", config: {} }] },
    ...AUTOMATION_PRESETS.map((preset, index) => ({
      id: id(112 + index),
      organizationId: ORG,
      name: preset.name,
      enabled: false,
      triggerKind: preset.key === "relatorio-economia" ? "data" : "evento",
      triggerEntity: preset.entity,
      triggerEvent: preset.event,
      schedule: preset.key === "relatorio-economia" ? "0 8 1 * *" : null,
      steps: JSON.parse(JSON.stringify(preset.steps)) as Record<string, unknown>[],
      presetKey: preset.key,
    })),
  ]);

  await database.insert(conversations).values({ id: id(120), organizationId: ORG, channel: "email", customerId: id(21), subject: "Dúvida sobre a cobrança de outubro", assigneeUserId: id(4), unread: true });
  await database.insert(messages).values([
    { conversationId: id(120), direction: "in", body: "Olá, recebi o demonstrativo e quero confirmar o desconto de 15%. É uma mensagem de demonstração." },
    { conversationId: id(120), direction: "out", body: "Olá, Maria. O desconto de 15% está aplicado sobre a energia compensada. Posso te enviar o detalhe." },
  ]);
  await database.insert(notifications).values([
    { organizationId: ORG, userId: id(2), kind: "pr_alert", title: "PR da Usina Buriti abaixo de 80%", body: "Um inversor está offline. A performance do mês ficou em 36%.", href: "/usinas/" + id(12) },
    { organizationId: ORG, userId: id(2), kind: "bill_error", title: "Fatura com erro de saldo", body: "A fatura de agosto da Casa Gama não passou na auditoria.", href: "/faturas/" + id(78) },
  ]);
  await database.insert(landingPages).values({ organizationId: ORG, slug: "economia", name: "Calcule sua economia", discountPct: "15", pipelineId: pipelineLeads, productId: id(99) });

  const customerFields = [
    ["birth_date", "Data de nascimento", "date"],
    ["profession", "Profissão", "text"],
    ["marital_status", "Estado civil", "list"],
    ["matricula", "Matrícula de cooperado", "text"],
    ["billing_day", "Dia de cobrança", "number"],
    ["next_reading", "Próxima leitura", "date"],
    ["separate_billing", "Boleto separado?", "boolean"],
    ["origin", "Origem do cadastro", "list"],
    ["note", "Observação interna", "text"],
  ] as const;
  await database.insert(customFieldDefinitions).values([
    ...customerFields.map(([key, name, type], index) => ({ organizationId: ORG, entity: "customer", key, name, type, system: true, sortOrder: index + 1, options: key === "marital_status" ? ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Viúvo(a)"] : [] })),
    { organizationId: ORG, entity: "consumer_unit", key: "economia_12m", name: "Economia prevista 12m", type: "formula", formula: null, system: false, sortOrder: 1, options: [] },
    { organizationId: ORG, entity: "consumer_unit", key: "pct_recomendado", name: "% recomendado", type: "formula", formula: null, system: false, sortOrder: 2, options: [] },
  ]);

  console.log("Seed pronto. Total a pagar da cobrança Beta:", draft.total);
  console.log(DOC);
  await getSql().end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

void sql;
