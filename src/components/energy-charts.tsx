"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type MonthPoint = {
  label: string;
  consumo: number;
  saldoAcumulado: number;
  gerada: number;
  saldoUtilizado: number;
  usina: number;
  consumidor: number;
  investidor: number;
};

const ENERGY = [
  { key: "consumo", name: "Consumo", color: "#e03131" },
  { key: "saldoAcumulado", name: "Saldo acumulado", color: "#a52a2a" },
  { key: "gerada", name: "Energia gerada", color: "#6cd34a" },
  { key: "saldoUtilizado", name: "Saldo utilizado", color: "#2e9e6b" },
] as const;

const MONEY = [
  { key: "usina", name: "Ganhos da usina", color: "#b87368" },
  { key: "consumidor", name: "Ganho do consumidor", color: "#0692e3" },
  { key: "investidor", name: "Ganho do investidor", color: "#3b2a5a" },
] as const;

export function EnergyCharts({ months, paid, waiting, overdue, open }: { months: MonthPoint[]; paid: number; waiting: number; overdue: number; open: number }) {
  const total = paid + waiting + overdue + open;
  const slices = [
    { name: "Lista de espera", value: open, color: "#94a3b8" },
    { name: "Pago", value: paid, color: "#22c55e" },
    { name: "Aguardando pagamento", value: waiting, color: "#f59e0b" },
    { name: "Vencido", value: overdue, color: "#ef4444" },
  ];
  return (
    <div className="grid gap-3 xl:grid-cols-[1.4fr_0.8fr]">
      <div className="space-y-3">
        <section className="rounded-lg border border-border bg-card p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold"><span className="grid h-5 w-5 place-items-center rounded-full bg-brand text-[10px] text-white">⚡</span> Balanço de Energia</h2>
            <span className="text-xs text-muted">kWh</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                {ENERGY.map((series) => <Bar key={series.key} dataKey={series.key} name={series.name} stackId="e" fill={series.color} />)}
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="rounded-lg border border-border bg-card p-3">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold"><span className="grid h-5 w-5 place-items-center rounded-full bg-brand text-[10px] text-white">$</span> Desempenho financeiro</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                {MONEY.map((series) => <Bar key={series.key} dataKey={series.key} name={series.name} stackId="m" fill={series.color} />)}
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <section className="rounded-lg border border-border bg-card p-3">
        <h2 className="text-sm font-bold">Status de pagamento</h2>
        <div className="relative mx-auto h-44 w-44">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={slices} dataKey="value" innerRadius={52} outerRadius={70} stroke="none">
                {slices.map((slice) => <Cell key={slice.name} fill={slice.color} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div><p className="text-2xl font-bold">{total}</p><p className="text-[10px] text-muted">Instalações</p></div>
          </div>
        </div>
        <ul className="space-y-1 text-xs">
          {slices.map((slice) => (
            <li key={slice.name} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full" style={{ background: slice.color }} />{slice.name}</span>
              <span>{slice.value} {total ? `${Math.round((slice.value / total) * 1000) / 10}%` : "0%"}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
