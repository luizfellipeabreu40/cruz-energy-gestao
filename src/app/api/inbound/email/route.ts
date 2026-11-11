import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { mailboxes } from "@/db/schema";
import { ingestBill } from "@/server/ops";

export async function POST(request: Request) {
  const secret = request.headers.get("x-inbound-secret");
  if (process.env.INBOUND_EMAIL_SECRET && secret !== process.env.INBOUND_EMAIL_SECRET) {
    return NextResponse.json({ error: "segredo inválido" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const to = String(body.to || "");
  const [box] = await db().select().from(mailboxes).where(eq(mailboxes.address, to));
  if (!box) return NextResponse.json({ error: "endereço desconhecido" }, { status: 404 });
  const bill = await ingestBill({
    organizationId: box.organizationId,
    source: "email",
    text: String(body.text || body.html || ""),
    autoCreate: false,
  });
  return NextResponse.json({ ok: true, billId: bill.id, status: bill.status });
}
