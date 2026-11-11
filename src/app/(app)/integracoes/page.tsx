import { Check } from "lucide-react";

const PORTALS = [
  "Afore", "APsystems", "AUXSOL", "Bedin Solar", "Bedin Solar Monitor", "BYD", "CSI CloudPro", "CSI Smart Energy", "CSI Cloud",
  "Chint FlexOM", "Dessmonitor", "Deye Cloud", "DAH Solar", "EcoSolys", "Elekeeper", "Elgin ShineMonitor", "Elgin Monitoramento",
  "Elsys", "Empalux", "Enphase", "Fimer", "Fox ESS", "Fox ESS Portal", "Fronius", "GE Solar", "GoodWe", "Growatt", "Hopewind",
];

export default function IntegracoesPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">All integrations</h1>
          <p className="text-xs text-muted">A Cruz Energy integra o monitoramento que está em uso. Os demais portais aparecem só como catálogo visual.</p>
        </div>
        <div className="flex gap-1 text-xs">
          <span className="rounded-md bg-brand px-3 py-1 font-bold text-white">Todas</span>
          <span className="rounded-md border border-border px-3 py-1">Ativas</span>
          <span className="rounded-md border border-border px-3 py-1">Inativas</span>
        </div>
      </div>
      <div>
        <h2 className="text-sm font-bold text-brand">Solar monitoring</h2>
        <p className="text-xs text-muted">Integrate your plants and monitor energy production.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-lg border border-border bg-card p-4">
          <img src="/images/gdash/solplanet-logo.webp" alt="Solplanet" className="h-6 w-auto object-contain" />
          <p className="mt-3 text-sm font-bold">Solplanet</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600"><Check size={13} /> Integrated</p>
          <p className="text-[11px] text-muted">Modo simulado</p>
        </article>
        {PORTALS.map((name) => (
          <article key={name} className="rounded-lg border border-border bg-card p-4">
            <p className="text-sm font-bold">{name}</p>
            <p className="mt-3 text-xs text-muted">Traga suas usinas da {name} para a Cruz Energy.</p>
            <p className="mt-3 text-[11px] font-bold text-muted">Fora de uso nesta conta</p>
          </article>
        ))}
      </div>
    </div>
  );
}
