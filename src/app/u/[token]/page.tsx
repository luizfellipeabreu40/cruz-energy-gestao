import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { plants } from "@/db/schema";
import { kwhLabel } from "@/lib/format";

export default async function PublicPlantPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [plant] = await db().select().from(plants).where(eq(plants.publicToken, token));
  if (!plant || !plant.publicAccessEnabled) notFound();
  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <p className="text-sm uppercase tracking-[0.16em] text-leaf">Cruz Energy</p>
      <h1 className="mt-2 text-3xl font-semibold text-pine">{plant.name}</h1>
      <p className="mt-4">Produção de hoje {kwhLabel(plant.production1d)}</p>
      <p>Últimos 30 dias {kwhLabel(plant.production30d)}</p>
      <p>PR do mês {plant.performanceRatioMonth ?? "—"}%</p>
    </main>
  );
}
