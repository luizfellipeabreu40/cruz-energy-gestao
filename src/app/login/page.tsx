import { CruzMark } from "@/components/brand";
import { login } from "@/server/actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const params = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f7f8fa] px-4 py-10">
      <div className="mb-6 flex w-full max-w-[420px] items-center justify-between">
        <CruzMark className="h-9 w-9 text-lg" />
        <p className="text-xs text-slate-500">Need help? <a className="underline" href="mailto:contato@cruzenergy.demo">Get in touch</a></p>
      </div>
      <form action={login} className="w-full max-w-[420px] rounded-lg border border-[#e6e8ee] bg-white p-6 shadow-sm">
        <h1 className="text-[22px] font-bold text-slate-900">Log in to your account</h1>
        <p className="mt-1 text-xs text-slate-500">Shared generation management in one place.</p>
        {params.erro ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-600">{params.erro}</p> : null}
        <label className="mt-5 block text-xs font-bold text-slate-700">Email
          <input data-testid="login-email" name="email" type="email" required placeholder="youremail@company.com" defaultValue="marina.owner@cruzenergy.demo" className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm font-normal outline-none focus:ring-2 focus:ring-[#0692e3]/30" />
        </label>
        <label className="mt-4 block text-xs font-bold text-slate-700">Password
          <input data-testid="login-password" name="password" type="password" required defaultValue="cruz-demo" className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm font-normal outline-none focus:ring-2 focus:ring-[#0692e3]/30" />
        </label>
        <div className="mt-3 flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-slate-600"><input name="remember" type="checkbox" defaultChecked className="accent-[#0692e3]" /> Remember me</label>
          <a className="font-bold text-brand" href="mailto:contato@cruzenergy.demo">Forgot your password?</a>
        </div>
        <button data-testid="login-submit" className="mt-4 h-9 w-full rounded-md bg-brand text-sm font-bold text-white" type="submit">Access my account</button>
        <div className="my-4 flex items-center gap-3 text-[10px] tracking-wide text-slate-400">
          <span className="h-px flex-1 bg-slate-200" /> OR CONTINUE WITH <span className="h-px flex-1 bg-slate-200" />
        </div>
        <button type="button" className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-slate-200 text-sm">
          <span className="font-bold text-[#4285F4]">G</span> Continue with Google
        </button>
        <details className="mt-4 text-[11px] text-slate-500">
          <summary>Código do autenticador, se o 2FA estiver ligado</summary>
          <input name="code" inputMode="numeric" className="mt-2 h-8 w-full rounded-md border border-slate-200 px-2" />
        </details>
      </form>
      <p className="mt-6 text-center text-[11px] text-slate-400">Terms of use · Privacy policy · Help center</p>
      <p className="mt-2 text-center text-[11px] text-slate-400">Demonstração: marina.owner@cruzenergy.demo · senha cruz-demo</p>
    </main>
  );
}
