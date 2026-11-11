export type OutboundMail = {
  to: string;
  subject: string;
  body: string;
  attachments?: { filename: string; content: Buffer }[];
};

export interface Mailer {
  mode: "mock" | "resend" | "smtp";
  send(message: OutboundMail): Promise<{ id: string; status: string }>;
}

export class MockMailer implements Mailer {
  mode = "mock" as const;
  async send(message: OutboundMail) {
    return { id: `mail_mock_${message.to}`, status: "mock" };
  }
}

export class ResendMailer implements Mailer {
  mode = "resend" as const;
  constructor(private apiKey: string, private from: string) {}
  async send(message: OutboundMail) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: this.from, to: message.to, subject: message.subject, text: message.body }),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(json?.message || `Resend respondeu ${response.status}`);
    return { id: json.id as string, status: "sent" };
  }
}

export function mailer(): Mailer {
  if (process.env.EMAIL_MODE === "resend" && process.env.RESEND_API_KEY) {
    return new ResendMailer(process.env.RESEND_API_KEY, process.env.EMAIL_FROM || "Cruz Energy <contato@cruzenergy.com.br>");
  }
  return new MockMailer();
}

export const deferredIntegrations = {
  whatsapp: { configured: false, message: "WhatsApp não está integrado na Cruz Energy. A ação fica registrada e não envia mensagem." },
  zapsign: { configured: false, message: "ZapSign não está em uso. Contratos podem ser anexados em PDF, sem assinatura digital." },
  nfse: { configured: false, message: "A emissão de NFS-e não está integrada. O botão Emitir NF informa a pendência." },
  telephony: { configured: false, message: "Telefonia virtual não está em uso." },
  instagram: { configured: false, message: "Instagram não está integrado na caixa de entrada." },
  google: { configured: false, message: "Google Agenda, Drive e Meet ficam como conexão opcional. Sem credencial, a agenda interna segue valendo." },
  cemigXml: { configured: false, message: "A baixa de XML da CEMIG não se aplica: a concessionária em uso é a Equatorial Goiás." },
} as const;
