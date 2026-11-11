import { NextResponse } from "next/server";
import { readUpload } from "@/server/ops";
import { readSession } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  const { id } = await context.params;
  const file = await readUpload(id);
  if (!file || file.file.organizationId !== session.organizationId) return NextResponse.json({ error: "não encontrado" }, { status: 404 });
  return new NextResponse(new Uint8Array(file.data), { headers: { "Content-Type": file.file.mime, "Content-Disposition": `inline; filename="${file.file.filename}"` } });
}
