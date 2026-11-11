export type PlantStatus =
  | "normal"
  | "offline"
  | "parcialmente_offline"
  | "alarme"
  | "sem_comunicacao"
  | "aguardando_integracao";

export function performanceRatio(actualKwh: number, expectedKwh: number): number | null {
  if (!expectedKwh || expectedKwh <= 0) return null;
  return Math.round((actualKwh / expectedKwh) * 10000) / 100;
}

export function derivePlantStatus(input: {
  hasCredential: boolean;
  credentialStatus?: "ativa" | "ociosa" | "sem_comunicacao" | "erro" | null;
  devices: { status: "online" | "offline" | "alarme" }[];
}): PlantStatus {
  if (!input.hasCredential && input.devices.length === 0) return "aguardando_integracao";
  if (
    (input.credentialStatus === "erro" || input.credentialStatus === "sem_comunicacao") &&
    input.devices.every((device) => device.status !== "online")
  ) {
    return "sem_comunicacao";
  }
  if (input.devices.length === 0) return "aguardando_integracao";
  if (input.devices.some((device) => device.status === "alarme")) return "alarme";
  if (input.devices.every((device) => device.status === "offline")) return "offline";
  if (input.devices.some((device) => device.status === "offline")) return "parcialmente_offline";
  return "normal";
}

export function shouldRaisePrAlert(
  pr: number | null,
  prefs: { belowPct?: number | null; abovePct?: number | null; alertZero?: boolean },
): string | null {
  if (pr == null) return null;
  if (prefs.alertZero && pr === 0) return "PR zerado";
  if (prefs.belowPct != null && pr < prefs.belowPct) return `PR mensal menor que ${prefs.belowPct}%`;
  if (prefs.abovePct != null && pr > prefs.abovePct) return `PR mensal maior que ${prefs.abovePct}%`;
  return null;
}

/** D-Q02: 5 falhas seguidas marcam a credencial como erro. */
export const DEFAULT_CREDENTIAL_ERROR_AFTER = 5;

export function nextCredentialStatus(failures: number, limit = DEFAULT_CREDENTIAL_ERROR_AFTER): "ativa" | "erro" {
  return failures >= limit ? "erro" : "ativa";
}
