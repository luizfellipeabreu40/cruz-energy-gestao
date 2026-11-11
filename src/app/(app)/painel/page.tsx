import Link from "next/link";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { charges, energyBills, notifications, organizations, plantAlerts, plants } from "@/db/schema";
import { PLANT_STATUS_LABEL } from "@/domain/labels";
import { brl, kwhLabel } from "@/lib/format";
import { readSession } from "@/lib/session";
import { settingsOf } from "@/server/map";
import { saveDashboardCards } from "@/server/record";

export default async function PainelPage() {
  const session = await readSession();
  const orgId = session!.organizationId;
  const [org] = await db().select().from(organizations).where(eq(organizations.id, orgId));
  const cards = settingsOf(org?.settings).dashboardCards ?? {};
  const show = (key: string) => cards[key] !== false;
  const plantRows = await db().select().from(plants).where(and(eq(plants.organizationId, orgId), isNull(plants.deletedAt)));
  const visible = session!.role === "cliente" ? [] : plantRows;
  const chargeRows = await db().select().from(charges).where(and(eq(charges.organizationId, orgId), isNull(charges.deletedAt)));
  const mine = session!.customerId ? chargeRows.filter((charge) => charge.customerId === session!.customerId) : chargeRows;
  const open = mine.filter((charge) => ["pending", "pending_payment", "overdue"].includes(charge.status));
  const production = visible.reduce((acc, plant) => acc + Number(plant.production30d || 0), 0);
  const power = visible.reduce((acc, plant) => acc + Number(plant.powerKwp || 0), 0);
  const alerts = await db().select().from(plantAlerts).orderBy(desc(plantAlerts.raisedAt)).limit(5);
  const notes = await db().select().from(notifications).where(eq(notifications.organizationId, orgId)).orderBy(desc(notifications.createdAt)).limit(5);
  const [{ bills }] = await db().select({ bills: sql<number>`count(*)` }).from(energyBills).where(eq(energyBills.organizationId, orgId));
  const counts = visible.reduce<Record<string, number>>((acc, plant) => ({ ...acc, [plant.status]: (acc[plant.status] || 0) + 1 }), {});

  return (
    <div>
      <PageHeader eyebrow="Cruz Energy" title={session!.role === "cliente" ? "Sua energia" : "Painel da operação"} description="Usinas em Goiás, faturas da Equatorial e cobranças do mês. Os dados desta base são de demonstração." />
      <form action={saveDashboardCards} className="mb-4 flex flex-wrap gap-3 text-sm">
        {[["power", "Potência"], ["production", "Produção"], ["charges", "Cobranças"], ["bills", "Faturas"], ["status", "Status"], ["alerts", "Alertas"]].map(([key, label]) => (
          <label key={key} className="flex items-center gap-1"><input name={key} type="checkbox" defaultChecked={show(key)} /> {label}</label>
        ))}
        <button className="font-semibold text-leaf" type="submit">Atualizar cartões</button>
      </form>
      <div className="grid gap-4 md:grid-cols-4">
        {show("power") ? <Stat label="Potência" value={`${power.toLocaleString("pt-BR")} kWp`} hint={`${visible.length} usinas`} /> : null}
        {show("production") ? <Stat label="Produção em 30 dias" value={kwhLabel(production)} /> : null}
        {show("charges") ? <Stat label="Cobranças em aberto" value={brl(open.reduce((acc, charge) => acc + Number(charge.amount), 0))} hint={`${open.length} títulos`} /> : null}
        {show("bills") ? <Stat label="Faturas na base" value={String(bills)} hint="Equatorial Goiás" /> : null}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        {show("status") ? <Card>
          <h2 className="text-lg font-semibold text-pine">Status das usinas</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {Object.entries(PLANT_STATUS_LABEL).map(([key, label]) => (
              <Link key={key} href={`/usinas?status=${key}`} className="rounded-2xl bg-sand px-3 py-3">
                <p className="text-2xl font-semibold text-pine">{counts[key] || 0}</p>
                <p className="text-sm text-muted">{label}</p>
              </Link>
            ))}
          </div>
          <div className="table-wrap mt-4">
            <table className="data">
              <thead><tr><th>Usina</th><th>Cidade</th><th>30 dias</th><th>PR</th><th>Status</th></tr></thead>
              <tbody>
                {visible.map((plant) => (
                  <tr key={plant.id}>
                    <td><Link className="font-semibold text-pine" href={`/usinas/${plant.id}`}>{plant.name}</Link></td>
                    <td>{plant.city}</td>
                    <td>{kwhLabel(plant.production30d)}</td>
                    <td>{plant.performanceRatioMonth ? `${plant.performanceRatioMonth}%` : "—"}</td>
                    <td><Badge tone={plant.alert ? "amber" : "mist"}>{PLANT_STATUS_LABEL[plant.status] || plant.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card> : null}
        <div className="space-y-4">
          {show("alerts") ? <Card>
            <h2 className="text-lg font-semibold text-pine">Alertas e avisos</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {notes.map((note) => (
                <li key={note.id}>
                  <Link href={note.href || "/painel"} className="font-semibold text-pine">{note.title}</Link>
                  <p className="text-muted">{note.body}</p>
                </li>
              ))}
              {alerts[0] ? <li className="text-muted">Performance: {alerts[0].message}</li> : null}
              {!notes.length ? <li className="text-muted">Nenhum aviso novo.</li> : null}
            </ul>
          </Card> : null}
          <Card>
            <h2 className="text-lg font-semibold text-pine">Primeiros passos</h2>
            <ol className="mt-3 space-y-2 text-sm text-muted">
              {["Dados da empresa", "Usuários da equipe", "Usina conectada", "Cliente e UC", "Regra de cobrança", "Conta Asaas em modo simulado", "Primeira fatura"].map((step, index) => (
                <li key={step}>{index + 1}. {step} — pronto na demonstração</li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
