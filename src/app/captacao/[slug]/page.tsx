import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { deals, landingPages, pipelinePhases } from "@/db/schema";

async function sendLead(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug"));
  const [page] = await db().select().from(landingPages).where(eq(landingPages.slug, slug));
  if (!page?.pipelineId) return;
  const [phase] = await db().select().from(pipelinePhases).where(eq(pipelinePhases.pipelineId, page.pipelineId));
  if (!phase) return;
  await db().insert(deals).values({ organizationId: page.organizationId, name: `Lead ${formData.get("name")}`, pipelineId: page.pipelineId, phaseId: phase.id, status: "OPEN", amount: "0" });
  redirect(`/captacao/${slug}?ok=1`);
}

export default async function CaptacaoPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { slug } = await params;
  const { ok } = await searchParams;
  const [page] = await db().select().from(landingPages).where(eq(landingPages.slug, slug));
  if (!page) notFound();
  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <p className="text-sm uppercase tracking-[0.16em] text-leaf">Cruz Energy</p>
      <h1 className="mt-3 text-4xl font-semibold text-pine">{page.name}</h1>
      <p className="mt-3 text-muted">Com {page.discountPct}% de desconto sobre a tarifa da energia compensada, a conta de luz muda de tamanho. Deixe seu contato — é uma simulação, sem proposta automática.</p>
      {ok ? <p className="mt-4 rounded-xl bg-mist px-3 py-2 text-sm">Recebemos. Um negócio entrou no funil de leads.</p> : null}
      <form action={sendLead} className="mt-6 grid gap-3">
        <input type="hidden" name="slug" value={slug} />
        <input name="name" required placeholder="Seu nome" className="rounded-xl border border-line px-3 py-2" />
        <input name="phone" placeholder="Telefone" className="rounded-xl border border-line px-3 py-2" />
        <button className="rounded-full bg-leaf px-4 py-3 font-semibold text-white">Quero uma estimativa</button>
      </form>
    </main>
  );
}
