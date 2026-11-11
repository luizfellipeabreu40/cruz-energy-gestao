import { login } from "@/server/actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const params = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden bg-pine px-12 py-16 text-sand lg:block">
        <p className="text-sm uppercase tracking-[0.2em] text-[#b7d7c6]">Cruz Energy</p>
        <h1 className="mt-6 max-w-md text-5xl font-semibold leading-tight">A geração compartilhada, com a conta na mesa.</h1>
        <p className="mt-6 max-w-md text-lg text-[#d5e7dc]">Usinas, unidades consumidoras, faturas da Equatorial Goiás e cobranças em boleto ou PIX — num painel só da Cruz.</p>
      </section>
      <section className="flex items-center justify-center px-6 py-16">
        <form action={login} className="w-full max-w-md rounded-3xl border border-line bg-paper p-8">
          <h2 className="text-2xl font-semibold text-pine">Entrar</h2>
          <p className="mt-1 text-sm text-muted">Use uma conta de demonstração. Senha: cruz-demo</p>
          {params.erro ? <p className="mt-4 rounded-xl bg-[#f8e4e1] px-3 py-2 text-sm text-clay">{params.erro}</p> : null}
          <label className="mt-6 block text-sm font-medium">E-mail
            <input data-testid="login-email" name="email" type="email" required defaultValue="marina.owner@cruzenergy.demo" className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
          </label>
          <label className="mt-4 block text-sm font-medium">Senha
            <input data-testid="login-password" name="password" type="password" required defaultValue="cruz-demo" className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
          </label>
          <label className="mt-4 block text-sm font-medium">Código do autenticador (se o 2FA estiver ligado)
            <input name="code" inputMode="numeric" className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
          </label>
          <button data-testid="login-submit" className="mt-6 w-full rounded-full bg-leaf py-3 font-semibold text-white" type="submit">Acessar o painel</button>
          <ul className="mt-6 space-y-1 text-xs text-muted">
            <li>marina.owner@cruzenergy.demo · proprietária</li>
            <li>carlos.admin@cruzenergy.demo · administrador</li>
            <li>ana.membro@cruzenergy.demo · membro</li>
            <li>cliente.alfa@cruzenergy.demo · cliente Maria Alfa</li>
          </ul>
        </form>
      </section>
    </main>
  );
}
