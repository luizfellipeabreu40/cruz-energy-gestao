import { NextResponse } from "next/server";
import { applyAsaasWebhook } from "@/server/ops";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const result = await applyAsaasWebhook(body);
  return NextResponse.json(result);
}
