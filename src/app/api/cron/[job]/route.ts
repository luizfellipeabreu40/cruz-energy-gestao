import { NextResponse } from "next/server";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { markOverdue, purgeTrash, resumeDueAutomations, syncPlantGeneration } from "@/server/ops";
import { sendDueMonthlyReports } from "@/server/record";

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
  } else if (job === "process-bills") {
    return NextResponse.json({ ok: true, note: "Faturas entram por upload, formulário ou e-mail. O reprocessamento em massa fica na lista." });
  } else if (job === "monthly-reports") {
    const result = await sendDueMonthlyReports();
    return NextResponse.json({ ok: true, ...result });
  } else {
    return NextResponse.json({ error: "job desconhecido" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, job });
}
