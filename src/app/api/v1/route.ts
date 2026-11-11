import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { charges, consumerUnits, customers, deals, energyBills, plants, tasks, tickets } from "@/db/schema";
import { authenticateApiKey } from "@/server/ops";

async function auth(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("apikey") || request.headers.get("authorization")?.replace("Bearer ", "") || null;
  return authenticateApiKey(token);
}

export async function GET(request: Request) {
  const key = await auth(request);
  if (!key) return NextResponse.json({ error: "API key inválida" }, { status: 401 });
  const url = new URL(request.url);
  const resource = url.searchParams.get("resource");
  const org = key.organizationId;
  const table = {
    plants: () => db().select().from(plants).where(and(eq(plants.organizationId, org), isNull(plants.deletedAt))),
    customers: () => db().select().from(customers).where(eq(customers.organizationId, org)),
    "consumer-units": () => db().select().from(consumerUnits).where(eq(consumerUnits.organizationId, org)),
    charges: () => db().select().from(charges).where(eq(charges.organizationId, org)),
    bills: () => db().select().from(energyBills).where(eq(energyBills.organizationId, org)),
    deals: () => db().select().from(deals).where(eq(deals.organizationId, org)),
    tasks: () => db().select().from(tasks).where(eq(tasks.organizationId, org)),
    tickets: () => db().select().from(tickets).where(eq(tickets.organizationId, org)),
  }[resource || ""];
  if (!table) return NextResponse.json({ resources: ["plants", "customers", "consumer-units", "charges", "bills", "deals", "tasks", "tickets"] });
  return NextResponse.json({ data: await table() });
}
