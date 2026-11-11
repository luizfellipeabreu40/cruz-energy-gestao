import { randomToken } from "@/lib/crypto";

export type GatewayChargeInput = {
  customerName: string;
  document: string;
  email: string;
  value: string;
  dueDate: string;
  description: string;
  externalReference: string;
};

export type GatewayCharge = {
  id: string;
  status: "PENDING" | "RECEIVED" | "OVERDUE" | "REFUNDED" | "DELETED";
  bankSlipUrl: string;
  identificationField: string;
  pixPayload: string;
};

export type GatewayLinkInput = {
  name: string;
  description?: string;
  value: string;
  kind: "unica" | "assinatura_recorrente" | "parcelada";
  installments?: number;
};

export interface PaymentGateway {
  mode: "mock" | "sandbox" | "live";
  provider: "asaas";
  ready: boolean;
  createCharge(input: GatewayChargeInput): Promise<GatewayCharge>;
  cancelCharge(id: string): Promise<void>;
  createPaymentLink(input: GatewayLinkInput): Promise<{ id: string; url: string }>;
}

function fakeLinha(value: string): string {
  const cents = String(Math.round(Number(value) * 100)).padStart(10, "0");
  return `23793.38128 60000.000003 00000.000400 1 8434${cents}`;
}

function fakePix(id: string, value: string): string {
  return `00020126580014BR.GOV.BCB.PIX0136${id}52040000530398654${value}5802BR5913CRUZ ENERGY6008GOIANIA62070503***6304MOCK`;
}

export class MockAsaasGateway implements PaymentGateway {
  mode = "mock" as const;
  provider = "asaas" as const;
  ready = true;
  async createCharge(input: GatewayChargeInput): Promise<GatewayCharge> {
    const id = `pay_mock_${randomToken(8)}`;
    return {
      id,
      status: "PENDING",
      bankSlipUrl: `https://sandbox.asaas.local/b/${id}`,
      identificationField: fakeLinha(input.value),
      pixPayload: fakePix(id, input.value),
    };
  }
  async cancelCharge() {}
  async createPaymentLink(input: GatewayLinkInput) {
    const id = `link_mock_${randomToken(6)}`;
    return { id, url: `https://sandbox.asaas.local/c/${id}?tipo=${input.kind}` };
  }
}

export class AsaasGateway implements PaymentGateway {
  provider = "asaas" as const;
  constructor(
    private apiKey: string,
    public mode: "sandbox" | "live",
    public ready = true,
  ) {}

  private base() {
    return this.mode === "live" ? "https://api.asaas.com/v3" : "https://sandbox.asaas.com/v3";
  }

  private async request(path: string, init?: RequestInit) {
    const response = await fetch(`${this.base()}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        access_token: this.apiKey,
        ...(init?.headers ?? {}),
      },
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json?.errors?.[0]?.description || `Asaas respondeu ${response.status}`);
    }
    return json;
  }

  async createCharge(input: GatewayChargeInput): Promise<GatewayCharge> {
    const customers = await this.request(`/customers?cpfCnpj=${input.document.replace(/\D/g, "")}`);
    let customerId = customers?.data?.[0]?.id as string | undefined;
    if (!customerId) {
      const created = await this.request("/customers", {
        method: "POST",
        body: JSON.stringify({ name: input.customerName, cpfCnpj: input.document.replace(/\D/g, ""), email: input.email }),
      });
      customerId = created.id;
    }
    const payment = await this.request("/payments", {
      method: "POST",
      body: JSON.stringify({
        customer: customerId,
        billingType: "BOLETO",
        value: Number(input.value),
        dueDate: input.dueDate,
        description: input.description,
        externalReference: input.externalReference,
      }),
    });
    const pix = await this.request(`/payments/${payment.id}/pixQrCode`).catch(() => null);
    return {
      id: payment.id,
      status: "PENDING",
      bankSlipUrl: payment.bankSlipUrl,
      identificationField: payment.identificationField,
      pixPayload: pix?.payload ?? "",
    };
  }

  async cancelCharge(id: string) {
    await this.request(`/payments/${id}`, { method: "DELETE" });
  }

  async createPaymentLink(input: GatewayLinkInput) {
    const chargeType = input.kind === "assinatura_recorrente" ? "RECURRENT" : input.kind === "parcelada" ? "INSTALLMENT" : "DETACHED";
    const link = await this.request("/paymentLinks", {
      method: "POST",
      body: JSON.stringify({
        name: input.name,
        description: input.description,
        value: Number(input.value),
        billingType: "UNDEFINED",
        chargeType,
        subscriptionCycle: input.kind === "assinatura_recorrente" ? "MONTHLY" : undefined,
        maxInstallmentCount: input.installments,
      }),
    });
    return { id: link.id, url: link.url };
  }
}

export function asaasGateway(input: { mode: string; apiKey: string | null; pixKeyConfigured: boolean } | null): PaymentGateway {
  if (!input) return new MockAsaasGateway();
  if ((input.mode === "sandbox" || input.mode === "live") && input.apiKey) {
    return new AsaasGateway(input.apiKey, input.mode);
  }
  const mock = new MockAsaasGateway();
  mock.ready = true;
  return mock;
}

export function mapAsaasEvent(event: string): string | null {
  if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") return "paid";
  if (event === "PAYMENT_OVERDUE") return "overdue";
  if (event === "PAYMENT_REFUNDED") return "refunded";
  if (event === "PAYMENT_DELETED") return "canceled";
  if (event === "PAYMENT_CREATED") return "pending_payment";
  return null;
}
