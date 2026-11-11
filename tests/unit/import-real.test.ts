import path from "node:path";
import { describe, expect, it } from "vitest";
import { externalUuid, resolveImport } from "@/domain/import-real";

const fixture = path.join(process.cwd(), "scripts/fixtures/exemplo");

describe("importação por id externo", () => {
  it("repete o mesmo uuid para o mesmo id externo", () => {
    expect(externalUuid("usina", "usina-exemplo-norte")).toBe(externalUuid("usina", "usina-exemplo-norte"));
    expect(externalUuid("usina", "usina-exemplo-norte")).not.toBe(externalUuid("cliente", "usina-exemplo-norte"));
  });

  it("liga usina, cliente, unidade, fatura e cobrança do exemplo", () => {
    const data = resolveImport(fixture, "11111111-1111-4111-8111-111111111111");
    expect(data.usinas).toHaveLength(1);
    expect(data.usinas[0].latitude).toBe("-16.6869");
    expect(data.usinas[0].credentialId).toBe(data.integracoes[0].id);
    expect(data.unidades[0].customerId).toBe(data.clientes[0].id);
    expect(data.unidades[0].plantId).toBe(data.usinas[0].id);
    expect(data.faturas[0].consumerUnitId).toBe(data.unidades[0].id);
    expect(data.cobrancas[0].customerId).toBe(data.clientes[0].id);
    expect(data.negocios[0].plantId).toBe(data.usinas[0].id);
    expect(data.atividades[0].dealId).toBe(data.negocios[0].id);
    expect(data.pipelines[0].name).toBe("Vendas");
  });
});
