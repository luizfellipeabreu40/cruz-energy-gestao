import { NextResponse } from "next/server";
import { db } from "@/db";
import { webhookInbox } from "@/db/schema";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  await db().insert(webhookInbox).values({ body });
  return NextResponse.json({ ok: true });
}
