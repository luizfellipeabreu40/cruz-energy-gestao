import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { Card, Field, Input, PageHeader, Select } from "@/components/ui";
import { db } from "@/db";
import { apiKeys, automations, billingRuleGroups, consumerUnits, customers, deals, emailTemplates, organizations, paymentProviderAccounts, plants, tasks, tickets, users, webhooks, webhookDeliveries } from "@/db/schema";
import { PERMISSION_TOGGLES } from "@/domain/labels";
import { deferredIntegrations } from "@/integrations/mail";
import { readSession } from "@/lib/session";
import { createApiKey, createWebhook, inviteUser, restoreEntity, saveCompany, saveSettings } from "@/server/actions";
import { enableTwoFactor, saveEmailTemplate, saveFormula } from "@/server/record";
import { customFieldDefinitions } from "@/db/schema";
import { settingsOf } from "@/server/map";

export default async function ConfigPage({ searchParams }: { searchParams: Promise<{ chave?: string; otp?: string }> }) {
  const { chave, otp } = await searchParams;
  const session = await readSession();
  const [org] = await db().select().from(organizations).where(eq(organizations.id, session!.organizationId));
  const settings = settingsOf(org?.settings);
  const people = await db().select().from(users).where(and(eq(users.organizationId, session!.organizationId), isNull(users.deletedAt)));
  const keys = await db().select().from(apiKeys).where(eq(apiKeys.organizationId, session!.organizationId));
  const hooks = await db().select().from(webhooks).where(eq(webhooks.organizationId, session!.organizationId));
  const deliveries = hooks.length ? await db().select().from(webhookDeliveries) : [];
  const templates = await db().select().from(emailTemplates).where(eq(emailTemplates.organizationId, session!.organizationId));
  const provider = await db().select().from(paymentProviderAccounts).where(eq(paymentProviderAccounts.organizationId, session!.organizationId));
  const rules = await db().select().from(billingRuleGroups).where(eq(billingRuleGroups.organizationId, session!.organizationId));
  const autos = await db().select({ n: sql<number>`count(*)` }).from(automations).where(eq(automations.organizationId, session!.organizationId));
  const deletedPlants = await db().select().from(plants).where(and(eq(plants.organizationId, session!.organizationId), isNotNull(plants.deletedAt)));
  const deletedCustomers = await db().select().from(customers).where(and(eq(customers.organizationId, session!.organizationId), isNotNull(customers.deletedAt)));
  const deletedUcs = await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, session!.organizationId), isNotNull(consumerUnits.deletedAt)));
  const fields = await db().select().from(customFieldDefinitions).where(eq(customFieldDefinitions.organizationId, session!.organizationId));
  return (
    <div className="space-y-8">
      <PageHeader title="Configurações" description="Conta única da Cruz Energy. Plano Avançado de demonstração, sem cobrança de assinatura." />
      <Card id="perfil">
        <h2 className="font-semibold">Perfil e autenticador</h2>
        <p className="mt-2 text-sm">{session!.name} · {session!.email}</p>
        {chave ? null : null}
        <form action={enableTwoFactor} className="mt-3"><button className="rounded-full border border-line px-4 py-2 text-sm">Ativar código de 6 dígitos</button></form>
        {otp ? <p className="mt-3 break-all text-xs">Cadastre este endereço no aplicativo autenticador: {otp}</p> : null}
      </Card>
      <Card id="conta">
        <h2 className="font-semibold">Conta</h2>
        <form action={saveCompany} className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label="Nome"><Input name="name" defaultValue={org?.name} /></Field>
          <Field label="CNPJ"><Input name="cnpj" defaultValue={org?.cnpj || ""} /></Field>
          <Field label="E-mail"><Input name="email" defaultValue={org?.email || ""} /></Field>
          <Field label="Telefone"><Input name="phone" defaultValue={org?.phone || ""} /></Field>
          <Field label="Cidade"><Input name="city" defaultValue={org?.city || ""} /></Field>
          <Field label="Domínio"><Input name="domain" defaultValue={org?.domain || ""} /></Field>
          <Field label="Remetente"><Input name="sender" defaultValue={org?.senderEmail || ""} /></Field>
          <div className="flex items-end"><button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Salvar conta</button></div>
        </form>
      </Card>
      <Card id="usuarios">
        <h2 className="font-semibold">Usuários</h2>
        <ul className="mt-2 text-sm">{people.map((person) => <li key={person.id}>{person.name} · {person.email} · {person.role}</li>)}</ul>
        <form action={inviteUser} className="mt-3 grid gap-2 md:grid-cols-4">
          <Input name="name" placeholder="Nome" required />
          <Input name="email" type="email" placeholder="E-mail" required />
          <Select name="role"><option value="membro">Membro</option><option value="admin">Admin</option><option value="cliente">Cliente</option></Select>
          <button className="rounded-full border border-line px-3 py-2 text-sm">Convidar</button>
        </form>
      </Card>
      <Card id="permissoes">
        <h2 className="font-semibold">Permissões</h2>
        <p className="mt-1 text-sm text-muted">Nove interruptores. Os nomes originais não foram capturados (Q-57); estes cobrem o que a operação precisa e podem ser renomeados.</p>
        <ul className="mt-3 grid gap-2 text-sm md:grid-cols-2">{PERMISSION_TOGGLES.map((toggle) => <li key={toggle.key}>{toggle.label}</li>)}</ul>
        <p className="mt-2 text-sm">Proprietário e administrador passam por todos. O membro de demonstração não gerencia usuários nem regras.</p>
      </Card>
      <Card id="notificacoes">
        <h2 className="font-semibold">Alertas de PR</h2>
        <form action={saveSettings} className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label="Avisar se o PR mensal for menor que (%)"><Input name="prBelow" type="number" defaultValue={settings.prBelowPct} /></Field>
          <Field label="Frequência (dias)"><Input name="prDays" type="number" defaultValue={settings.prAlertEveryDays} /></Field>
          <Field label="Cobrança vencida"><Select name="overdueMode" defaultValue={settings.overdueMode}><option value="daily_after_due">Job diário + webhook do Asaas</option><option value="manual_only">Só manual (Q-29 sem automação)</option></Select></Field>
          <Field label="Rateio acima de 100%"><Select name="rateioMode" defaultValue={settings.rateioMode}><option value="warn">Avisar</option><option value="block">Bloquear</option></Select></Field>
          <Field label="Relatório do investidor sem fatura"><Select name="investorMissing" defaultValue={settings.investorMissingBills}><option value="warn">Avisar e gerar incompleto</option><option value="block">Bloquear</option></Select></Field>
          <Field label="Tolerância da auditoria (kWh)"><Input name="tolerance" defaultValue={settings.auditToleranceKwh} /></Field>
          <Field label="Texto do aviso da Lei 14.300"><Input name="law" defaultValue={settings.law14300Notice} placeholder="Ainda não confirmado (Q-75)" /></Field>
          <label className="text-sm"><input name="autoCapture" type="checkbox" defaultChecked={settings.autoCaptureEnabled} /> Captura automática de faturas disponível</label>
          <button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white">Salvar preferências</button>
        </form>
      </Card>
      <Card id="email">
        <h2 className="font-semibold">Modelos de e-mail</h2>
        {templates.map((template) => (
          <form key={template.id} action={saveEmailTemplate} className="mt-3 grid gap-2">
            <input type="hidden" name="id" value={template.id} />
            <p className="font-medium">{template.name}</p>
            <Input name="subject" defaultValue={template.subject ?? ""} />
            <textarea name="body" defaultValue={template.body} rows={4} className="rounded-xl border border-line px-3 py-2 text-sm" />
            <button className="justify-self-start text-sm font-semibold text-leaf" type="submit">Salvar modelo</button>
          </form>
        ))}
      </Card>
      <Card id="propriedades">
        <h2 className="font-semibold">Propriedades</h2>
        <ul className="mt-2 text-sm">{fields.map((field) => <li key={field.id}>{field.entity} · {field.name} · {field.type}{field.formula ? ` · ${field.formula}` : ""}</li>)}</ul>
        <form action={saveFormula} className="mt-3 grid gap-2 md:grid-cols-2">
          <Input name="name" placeholder="Nome do campo" required />
          <Input name="key" placeholder="chave" required />
          <Select name="entity"><option value="customer">Cliente</option><option value="consumer_unit">UC</option><option value="plant">Usina</option></Select>
          <Select name="type"><option value="text">Texto</option><option value="number">Número</option><option value="date">Data</option><option value="list">Lista</option><option value="boolean">Sim/não</option><option value="formula">Fórmula</option><option value="counter">Contador</option><option value="status">Status</option><option value="money">Moeda</option></Select>
          <Input name="formula" placeholder="Fórmula, se houver. Vazio até confirmar (Q-10)" />
          <Input name="options" placeholder="Opções da lista, separadas por vírgula" />
          <button className="rounded-full bg-leaf px-4 py-2 text-sm font-semibold text-white" type="submit">Criar campo</button>
        </form>
        {fields.filter((field) => field.type === "formula").map((field) => (
          <form key={field.id} action={saveFormula} className="mt-2 flex gap-2">
            <input type="hidden" name="id" value={field.id} />
            <Input name="formula" defaultValue={field.formula ?? ""} placeholder={`Fórmula de ${field.name}`} />
            <button className="text-sm font-semibold text-leaf" type="submit">Gravar fórmula</button>
          </form>
        ))}
      </Card>
      <Card id="integracoes">
        <h2 className="font-semibold">Integrações</h2>
        <p className="text-sm">Asaas: {provider[0]?.mode} · PIX {provider[0]?.pixKeyConfigured ? "configurado no simulador" : "sem chave"}</p>
        <p className="text-sm">Solplanet: modo {process.env.SOLPLANET_MODE || "mock"}</p>
        <p className="text-sm">E-mail: modo {process.env.EMAIL_MODE || "mock"} · remetente {org?.senderEmail}</p>
        <ul className="mt-2 text-sm text-muted">
          <li>{deferredIntegrations.whatsapp.message}</li>
          <li>{deferredIntegrations.zapsign.message}</li>
          <li>{deferredIntegrations.telephony.message}</li>
          <li>{deferredIntegrations.google.message}</li>
          <li>{deferredIntegrations.cemigXml.message}</li>
        </ul>
      </Card>
      <Card id="api">
        <h2 className="font-semibold">API e webhooks</h2>
        {chave ? <p className="mt-2 rounded-xl bg-mist px-3 py-2 text-sm">Chave nova, mostrada uma vez: {chave}</p> : null}
        <ul className="mt-2 text-sm">{keys.map((key) => <li key={key.id}>{key.prefix}… · {key.enabled ? "ativa" : "desativada"}</li>)}</ul>
        <form action={createApiKey} className="mt-2"><button className="text-sm font-semibold text-leaf">Gerar chave (invalida a anterior)</button></form>
        <form action={createWebhook} className="mt-4 grid gap-2 md:grid-cols-3">
          <Input name="name" placeholder="Nome" />
          <Input name="url" placeholder="https://..." required />
          <Input name="events" placeholder="deal.created,ticket.created" />
          <button className="rounded-full border border-line px-3 py-2 text-sm">Criar webhook</button>
        </form>
        <ul className="mt-2 text-xs text-muted">{hooks.map((hook) => <li key={hook.id}>{hook.name} · {hook.url} · entregas {deliveries.filter((item) => item.webhookId === hook.id).length}</li>)}</ul>
      </Card>
      <Card id="rewards">
        <h2 className="font-semibold">Rewards</h2>
        <p className="mt-2 text-sm text-muted">A conta de demonstração não usa programa de recompensas.</p>
      </Card>
      <Card id="limites">
        <h2 className="font-semibold">Limites</h2>
        <p className="text-sm">Conta única, plano {org?.plan}. Regras de cobrança: {rules.length}. Automações: {autos[0]?.n}. Sem franquia comercial — a Cruz não revende o sistema (Q-60).</p>
      </Card>
      <Card id="lixeira">
        <h2 className="font-semibold">Itens excluídos</h2>
        <p className="text-sm text-muted">Ficam 30 dias e podem ser restaurados. Depois o cron apaga de vez.</p>
        {[...deletedPlants.map((item) => ({ table: "plants", id: item.id, name: item.name })), ...deletedCustomers.map((item) => ({ table: "customers", id: item.id, name: item.name })), ...deletedUcs.map((item) => ({ table: "consumerUnits", id: item.id, name: item.nome }))].map((item) => (
          <form key={item.id} action={restoreEntity} className="mt-2 flex items-center justify-between text-sm">
            <span>{item.name}</span>
            <input type="hidden" name="table" value={item.table} />
            <input type="hidden" name="id" value={item.id} />
            <button className="font-semibold text-leaf">Restaurar</button>
          </form>
        ))}
        {!deletedPlants.length && !deletedCustomers.length && !deletedUcs.length ? <p className="mt-2 text-sm">Lixeira vazia.</p> : null}
      </Card>
    </div>
  );
}
