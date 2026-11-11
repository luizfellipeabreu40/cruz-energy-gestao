import { eq, inArray } from "drizzle-orm";
import { db, getSql } from "@/db";
import {
  chargeCommissions,
  chargeUnits,
  charges,
  consumerUnits,
  customerPlants,
  customers,
  dealProducts,
  deals,
  energyBillPlants,
  energyBills,
  energyCreditSources,
  organizations,
  pipelinePhases,
  pipelines,
  plantCredentials,
  plants,
  tasks,
} from "@/db/schema";
import { resolveImport } from "@/domain/import-real";

const dir = process.argv[2];
if (!dir) {
  console.error("Uso: npx tsx scripts/import-real.ts <pasta-com-json>");
  process.exit(1);
}

async function main() {
  const database = db();
  const [org] = await database.select().from(organizations).limit(1);
  if (!org) throw new Error("Nenhuma empresa no banco. Rode o seed antes para criar a Cruz Energy.");
  const data = resolveImport(dir, org.id);
  const orgCharges = await database.select({ id: charges.id }).from(charges).where(eq(charges.organizationId, org.id));
  const chargeIds = orgCharges.map((row) => row.id);
  if (chargeIds.length) {
    await database.delete(chargeCommissions).where(inArray(chargeCommissions.chargeId, chargeIds));
    await database.delete(chargeUnits).where(inArray(chargeUnits.chargeId, chargeIds));
  }
  await database.delete(charges).where(eq(charges.organizationId, org.id));
  const orgBills = await database.select({ id: energyBills.id }).from(energyBills).where(eq(energyBills.organizationId, org.id));
  const billIds = orgBills.map((row) => row.id);
  if (billIds.length) await database.delete(energyBillPlants).where(inArray(energyBillPlants.billId, billIds));
  await database.delete(energyBills).where(eq(energyBills.organizationId, org.id));
  const orgUnits = await database.select({ id: consumerUnits.id }).from(consumerUnits).where(eq(consumerUnits.organizationId, org.id));
  const unitIds = orgUnits.map((row) => row.id);
  if (unitIds.length) await database.delete(energyCreditSources).where(inArray(energyCreditSources.consumerUnitId, unitIds));
  await database.delete(consumerUnits).where(eq(consumerUnits.organizationId, org.id));
  const orgCustomers = await database.select({ id: customers.id }).from(customers).where(eq(customers.organizationId, org.id));
  const customerIds = orgCustomers.map((row) => row.id);
  if (customerIds.length) await database.delete(customerPlants).where(inArray(customerPlants.customerId, customerIds));
  await database.delete(customers).where(eq(customers.organizationId, org.id));
  const orgDeals = await database.select({ id: deals.id }).from(deals).where(eq(deals.organizationId, org.id));
  const dealIds = orgDeals.map((row) => row.id);
  if (dealIds.length) await database.delete(dealProducts).where(inArray(dealProducts.dealId, dealIds));
  await database.delete(deals).where(eq(deals.organizationId, org.id));
  await database.delete(tasks).where(eq(tasks.organizationId, org.id));
  await database.delete(plants).where(eq(plants.organizationId, org.id));
  await database.delete(plantCredentials).where(eq(plantCredentials.organizationId, org.id));
  if (data.integracoes.length) await database.insert(plantCredentials).values(data.integracoes);
  if (data.usinas.length) await database.insert(plants).values(data.usinas);
  if (data.clientes.length) await database.insert(customers).values(data.clientes);
  if (data.unidades.length) await database.insert(consumerUnits).values(data.unidades);
  if (data.faturas.length) await database.insert(energyBills).values(data.faturas);
  if (data.cobrancas.length) await database.insert(charges).values(data.cobrancas);
  if (data.pipelines.length) await database.insert(pipelines).values(data.pipelines).onConflictDoNothing();
  if (data.phases.length) await database.insert(pipelinePhases).values(data.phases).onConflictDoNothing();
  if (data.negocios.length) await database.insert(deals).values(data.negocios);
  if (data.atividades.length) await database.insert(tasks).values(data.atividades);
  console.log(JSON.stringify({
    empresa: org.name,
    integracoes: data.integracoes.length,
    usinas: data.usinas.length,
    clientes: data.clientes.length,
    unidades: data.unidades.length,
    faturas: data.faturas.length,
    cobrancas: data.cobrancas.length,
    negocios: data.negocios.length,
    atividades: data.atividades.length,
  }, null, 2));
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getSql().end({ timeout: 1 });
  });
