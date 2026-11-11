export type PortalPlant = { id: string; name: string; powerKwp: number };
export type DailyPoint = { date: string; energyKwh: number };

export interface InverterPortal {
  code: "solplanet";
  mode: "mock" | "live";
  testConnection(): Promise<{ ok: boolean; message: string }>;
  listPlants(): Promise<PortalPlant[]>;
  fetchDaily(portalPlantId: string, from: string, to: string, estimateMonthKwh: number): Promise<DailyPoint[]>;
}

function daysInRange(from: string, to: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export class MockSolplanet implements InverterPortal {
  code = "solplanet" as const;
  mode = "mock" as const;
  constructor(private plants: PortalPlant[]) {}
  async testConnection() {
    return { ok: true, message: "Conexão simulada com o portal Solplanet (AISWEI)." };
  }
  async listPlants() {
    return this.plants;
  }
  async fetchDaily(portalPlantId: string, from: string, to: string, estimateMonthKwh: number) {
    const daily = estimateMonthKwh > 0 ? estimateMonthKwh / 30 : 40;
    return daysInRange(from, to).map((date, index) => {
      const wave = 0.82 + ((index + portalPlantId.length) % 7) * 0.04;
      return { date, energyKwh: Math.round(daily * wave * 10) / 10 };
    });
  }
}

export class LiveSolplanet implements InverterPortal {
  code = "solplanet" as const;
  mode = "live" as const;
  constructor(
    private credentials: { appKey: string; appSecret: string; token: string },
    private base = process.env.SOLPLANET_API_BASE || "https://api.aisweicloud.com",
  ) {}

  private async request(path: string) {
    const response = await fetch(`${this.base}${path}`, {
      headers: {
        token: this.credentials.token,
        appKey: this.credentials.appKey,
        appSecret: this.credentials.appSecret,
      },
    });
    if (!response.ok) throw new Error(`Solplanet respondeu ${response.status}`);
    return response.json();
  }

  async testConnection() {
    await this.request("/v1/plants");
    return { ok: true, message: "Portal Solplanet respondeu." };
  }

  async listPlants() {
    const json = await this.request("/v1/plants");
    const list = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    return list.map((item: { id?: string; plantId?: string; name?: string; power?: number }) => ({
      id: String(item.id ?? item.plantId),
      name: String(item.name ?? "Usina"),
      powerKwp: Number(item.power ?? 0),
    }));
  }

  async fetchDaily(portalPlantId: string, from: string, to: string) {
    const json = await this.request(`/v1/plants/${portalPlantId}/generation?from=${from}&to=${to}`);
    const list = Array.isArray(json?.data) ? json.data : [];
    return list.map((item: { date: string; energy?: number; energyKwh?: number }) => ({
      date: item.date,
      energyKwh: Number(item.energyKwh ?? item.energy ?? 0),
    }));
  }
}

export function solplanetPortal(input: { mode: string; appKey?: string | null; appSecret?: string | null; token?: string | null; plants: PortalPlant[] }): InverterPortal {
  if (input.mode === "live" && input.appKey && input.appSecret && input.token) {
    return new LiveSolplanet({ appKey: input.appKey, appSecret: input.appSecret, token: input.token });
  }
  return new MockSolplanet(input.plants);
}
