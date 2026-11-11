import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function PageHeader({ title, eyebrow, description, actions }: { title: string; eyebrow?: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.16em] text-leaf">{eyebrow}</p> : null}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-pine">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

const buttonClass = {
  primary: "bg-leaf text-white hover:bg-pine",
  outline: "border border-line bg-paper text-ink hover:bg-sand",
  danger: "bg-clay text-white",
  ghost: "text-pine hover:bg-mist",
};

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClass }) {
  return <button className={`inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition ${buttonClass[variant]} disabled:opacity-50 ${className}`} {...props} />;
}

export function ButtonLink({ href, variant = "primary", children }: { href: string; variant?: keyof typeof buttonClass; children: ReactNode }) {
  return <Link href={href} className={`inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold ${buttonClass[variant]}`}>{children}</Link>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-pine">{label}</span>
      {children}
    </label>
  );
}

const control = "w-full rounded-xl border border-line bg-paper px-3 py-2 outline-none ring-leaf focus:ring-2";
export function Input(props: InputHTMLAttributes<HTMLInputElement>) { return <input className={control} {...props} />; }
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) { return <select className={control} {...props} />; }
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className={control} {...props} />; }

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`rounded-3xl border border-line bg-paper p-5 shadow-[0_1px_0_rgba(18,56,44,0.04)] ${className}`}>{children}</section>;
}

export function Badge({ children, tone = "mist" }: { children: ReactNode; tone?: "mist" | "amber" | "clay" | "sand" }) {
  const tones = { mist: "bg-mist text-pine", amber: "bg-[#f8ead0] text-amber", clay: "bg-[#f8e4e1] text-clay", sand: "bg-sand text-muted" };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-paper px-6 py-12 text-center">
      <h2 className="text-lg font-semibold text-pine">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-pine">{value}</p>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </Card>
  );
}
