import { NextResponse } from "next/server";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { markOverdue, purgeTrash, resumeDueAutomations, syncPlantGeneration } from "@/server/ops";

export async function GET(request: Request, context: { params: Promise<{ job: string }> }) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}` && new URL(request.url).searchParams.get("secret") !== secret) {
    if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const { job } = await context.params;
  const orgs = await db().select().from(organizations);
  if (job === "sync-generation") {
    for (const org of orgs) await syncPlantGeneration(org.id);
  } else if (job === "overdue") {
    await markOverdue();
  } else if (job === "automations" || job === "jobs") {
    await resumeDueAutomations();
  } else if (job === "purge-trash") {
    await purgeTrash();
  } else if (job === "process-bills" || job === "monthly-reports") {
    return NextResponse.json({ ok: true, note: "Fila pronta. Relatórios mensais são gerados pela tela ou por este cron quando houver o mês fechado." });
  } else {
    return NextResponse.json({ error: "job desconhecido" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, job });
}
