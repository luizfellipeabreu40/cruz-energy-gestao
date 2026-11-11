/** Textos originais da Cruz Energy. Variáveis confirmadas na ajuda e as de uso interno. */
export const EMAIL_TEMPLATES = [
  {
    key: "envio-relatorio-producao",
    name: "Envio de relatório de produção",
    subject: "Relatório de produção — {{plant_name}} — {{reference_month}}",
    body: "Olá, {{name}}.\n\nSegue o relatório de produção da usina {{plant_name}} referente a {{reference_month}}.\n\nEquipe Cruz Energy",
  },
  {
    key: "envio-cobranca",
    name: "Envio de cobrança",
    subject: "Sua cobrança Cruz Energy — {{reference_month}}",
    body: "Olá, {{name}}.\n\nSua cobrança de {{reference_month}} no valor de {{amount}} vence em {{due_date}}.\nAcesse o boleto e o PIX: {{Billing_link}}\n\nEquipe Cruz Energy",
  },
  {
    key: "cobranca-vencida",
    name: "Cobrança vencida",
    subject: "Cobrança em aberto — {{reference_month}}",
    body: "Olá, {{name}}.\n\nIdentificamos a cobrança de {{amount}} com vencimento em {{due_date}} ainda em aberto.\nLink para pagamento: {{Billing_link}}\n\nSe o pagamento já foi feito, desconsidere esta mensagem.\n\nEquipe Cruz Energy",
  },
] as const;

export const TEMPLATE_VARIABLES = [
  "{{name}}",
  "{{Billing_link}}",
  "{{automation_document_link}}",
  "{{due_date}}",
  "{{amount}}",
  "{{plant_name}}",
  "{{reference_month}}",
  "{{customer_document}}",
];

export function renderTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? "");
}

/** D-Q74: passos de Contrato PF/PJ e do relatório mensal são padrão configurável, porque o original não foi aberto. */
export const AUTOMATION_PRESETS = [
  {
    key: "preparacao-negocio",
    name: "Preparação do negócio",
    description: "Quando um negócio é criado, abre uma tarefa e envia um e-mail.",
    entity: "negocio",
    event: "criado",
    steps: [
      { kind: "acao", action: "criar_tarefa", config: { priority: "LOW", type: "Email", note: "Entrar em contato com o cliente por email." } },
      { kind: "acao", action: "enviar_email", config: { templateKey: "envio-relatorio-producao" } },
    ],
  },
  {
    key: "cobranca-vencida",
    name: "Mensagem de cobrança vencida",
    description: "Depois de um atraso opcional, envia e-mail se a cobrança seguir pendente.",
    entity: "cobranca",
    event: "atualizado",
    steps: [
      { kind: "atraso", days: 1 },
      { kind: "condicao", field: "cobranca.status", op: "eq", value: "pending" },
      { kind: "acao", action: "enviar_email", config: { templateKey: "cobranca-vencida" } },
    ],
  },
  {
    key: "envio-proposta",
    name: "Envio de proposta",
    description: "Cria o documento da proposta e envia o link.",
    entity: "negocio",
    event: "atualizado",
    steps: [
      { kind: "condicao", field: "negocio.status", op: "eq", value: "OPEN" },
      { kind: "acao", action: "criar_documento", config: { templateKey: "proposta" } },
      { kind: "acao", action: "enviar_email", config: { templateKey: "envio-cobranca" } },
    ],
  },
  {
    key: "contrato-pf",
    name: "Contrato PF",
    description: "Rascunho configurável: cria documento de contrato de pessoa física. ZapSign não está em uso.",
    entity: "contrato",
    event: "criado",
    steps: [
      { kind: "acao", action: "criar_documento", config: { templateKey: "contrato-pf" } },
      { kind: "acao", action: "enviar_email", config: { templateKey: "envio-cobranca" } },
    ],
  },
  {
    key: "contrato-pj",
    name: "Contrato PJ",
    description: "Rascunho configurável: cria documento de contrato de pessoa jurídica.",
    entity: "contrato",
    event: "criado",
    steps: [{ kind: "acao", action: "criar_documento", config: { templateKey: "contrato-pj" } }],
  },
  {
    key: "lembrete-pagamento",
    name: "Lembrete de pagamento",
    description: "Após a criação da cobrança, espera e só envia se o pagamento seguir pendente.",
    entity: "cobranca",
    event: "criado",
    steps: [
      { kind: "atraso", days: 3 },
      { kind: "condicao", field: "cobranca.status", op: "eq", value: "pending" },
      { kind: "acao", action: "enviar_email", config: { templateKey: "envio-cobranca" } },
    ],
  },
  {
    key: "relatorio-economia",
    name: "Relatório de economia mensal",
    description: "No dia agendado, envia o relatório de economia. Passos padrão, ajustáveis.",
    entity: "usina",
    event: "atualizado",
    steps: [{ kind: "acao", action: "enviar_email", config: { templateKey: "envio-relatorio-producao" } }],
  },
] as const;
