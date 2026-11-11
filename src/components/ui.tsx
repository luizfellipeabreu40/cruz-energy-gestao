import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function PageHeader({ title, eyebrow, description, actions }: { title: string; eyebrow?: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        {eyebrow ? <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{eyebrow}</p> : null}
        <h1 className="text-lg font-bold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="mt-0.5 max-w-3xl text-xs text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const buttonClass = {
  primary: "bg-brand text-white hover:bg-[#057fc7]",
  outline: "border border-border bg-card text-foreground hover:bg-secondary",
  danger: "bg-red-500 text-white",
  ghost: "text-foreground hover:bg-secondary",
};

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClass }) {
  return <button className={`inline-flex h-8 items-center justify-center gap-1 rounded-md px-3 text-xs font-bold transition ${buttonClass[variant]} disabled:opacity-50 ${className}`} {...props} />;
}

export function ButtonLink({ href, variant = "primary", children }: { href: string; variant?: keyof typeof buttonClass; children: ReactNode }) {
  return <Link href={href} className={`inline-flex h-8 items-center justify-center gap-1 rounded-md px-3 text-xs font-bold ${buttonClass[variant]}`}>{children}</Link>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block font-bold text-foreground">{label}</span>
      {children}
    </label>
  );
}

const control = "h-8 w-full rounded-md border border-border bg-card px-2.5 text-xs outline-none focus:ring-2 focus:ring-[#0692e3]/40";
export function Input(props: InputHTMLAttributes<HTMLInputElement>) { return <input className={control} {...props} />; }
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) { return <select className={control} {...props} />; }
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className={`${control} h-auto py-2`} {...props} />; }

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`rounded-lg border border-border bg-card p-4 ${className}`}>{children}</section>;
}

export function Badge({ children, tone = "mist" }: { children: ReactNode; tone?: "mist" | "amber" | "clay" | "sand" }) {
  const tones = {
    mist: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-800",
    clay: "bg-red-100 text-red-600",
    sand: "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-300",
  };
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${tones[tone]}`}>{children}</span>;
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <h2 className="text-sm font-bold">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-xs text-muted">{body}</p>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

export function Kpi({ icon, label, value, total, tone }: { icon: ReactNode; label: string; value: number; total?: number; tone: string }) {
  return (
    <div className="flex min-w-[140px] flex-1 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5">
      <span className={`grid h-7 w-7 place-items-center rounded-full text-white ${tone}`}>{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-[11px] text-muted">{label}</p>
        <p className="text-sm font-bold">{value}{total != null ? <span className="font-normal text-muted"> / {total}</span> : null}</p>
      </div>
    </div>
  );
}

export function Delta({ value }: { value: number | null }) {
  if (value == null || !Number.isFinite(value)) return <span className="text-muted">—</span>;
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${up ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"}`}>
      {up ? "↑" : "↓"} {Math.abs(value).toFixed(2)}%
    </span>
  );
}

export function Avatar({ name, tone = "bg-brand" }: { name: string; tone?: string }) {
  const letter = (name || "?").trim().charAt(0).toUpperCase();
  return <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold text-white ${tone}`}>{letter}</span>;
}
