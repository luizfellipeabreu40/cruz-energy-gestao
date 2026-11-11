/** Extração estruturada opcional. Sem chave, o extrator de texto segue sozinho. */
export async function rewriteBillTextWithAi(text: string): Promise<string | null> {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) return null;
  const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.AI_GATEWAY_MODEL || "openai/gpt-4.1-mini",
      messages: [{
        role: "user",
        content: `Reescreva a fatura de energia abaixo só com estas linhas, em português, sem inventar número que não esteja no texto: UC:, Mês de referência: MM/AAAA, Vencimento: DD/MM/AAAA, Total a pagar: R$ 0,00, Iluminação pública: R$ 0,00, Consumo HFP: 0 kWh, Compensado HFP: 0 kWh, Injeção HFP: 0 kWh, Saldo de crédito: 0 kWh, Tarifa HFP: 0, EQUATORIAL.\n\n${text.slice(0, 14000)}`,
      }],
    }),
  });
  if (!response.ok) return null;
  const json = await response.json();
  return json.choices?.[0]?.message?.content ?? null;
}
