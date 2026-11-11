import { describe, expect, it } from "vitest";
import {
  assertMerge,
  customerColumn,
  discountChangeNote,
  parseMonthlyEstimates,
  parseTags,
  suggestInboxReply,
  tasksInMonth,
} from "@/domain/forms";
import { demoGenerationSeries, periodChange } from "@/domain/generation";

describe("cadastro de usina", () => {
  it("guarda as 12 estimativas e ignora texto inválido", () => {
    const values = parseMonthlyEstimates(["100", "200,5", "", "x", "4"]);
    expect(values).toHaveLength(12);
    expect(values[0]).toBe(100);
    expect(values[1]).toBe(200.5);
    expect(values[2]).toBe(0);
    expect(values[3]).toBe(0);
    expect(values[11]).toBe(0);
  });

  it("separa tags por vírgula", () => {
    expect(parseTags(" SPE, Goiânia , ,")).toEqual(["SPE", "Goiânia"]);
  });
});

describe("variação da geração de demonstração", () => {
  it("mostra alta em 1 dia, 30 dias e 12 meses", () => {
    const points = demoGenerationSeries();
    expect(points).toHaveLength(730);
    expect(periodChange(points, 1)).toBeCloseTo(39.8, 1);
    expect(periodChange(points, 30)).toBeCloseTo(33.07, 1);
    expect(periodChange(points, 365)).toBeCloseTo(24, 1);
  });
});

describe("quadro de clientes e mesclagem", () => {
  it("deriva a coluna e respeita a escolha manual", () => {
    expect(customerColumn({}, ["vencido", "aguardando"])).toBe("Vencido");
    expect(customerColumn({}, ["aguardando"])).toBe("Aguardando pagamento");
    expect(customerColumn({}, ["nao_emitida"])).toBe("Aguardando conexão");
    expect(customerColumn({}, ["recebido"])).toBe("Pago");
    expect(customerColumn({}, [])).toBe("Sem status");
    expect(customerColumn({ quadro: "Pago" }, ["vencido"])).toBe("Pago");
  });

  it("recusa mesclar um cadastro com ele mesmo", () => {
    expect(assertMerge("a", "a")).toMatch(/ele mesmo/);
    expect(assertMerge("a", "b")).toBeNull();
  });
});

describe("demais lacunas operacionais", () => {
  it("registra a troca de desconto", () => {
    expect(discountChangeNote(15, 18)).toBe("15% → 18%");
    expect(discountChangeNote(null, 10)).toBe("— → 10%");
  });

  it("sugere resposta de e-mail sem enviar", () => {
    expect(suggestInboxReply("Maria", "cobrança de outubro")).toContain("Maria");
    expect(suggestInboxReply("Maria", "cobrança de outubro")).toContain("cobrança de outubro");
  });

  it("agrupa tarefas no dia do mês", () => {
    const buckets = tasksInMonth(
      [
        { id: "a", dueDate: "2026-11-12T15:00:00.000Z" },
        { id: "b", dueDate: "2026-11-12" },
        { id: "c", dueDate: "2026-10-01" },
      ],
      "2026-11",
    );
    expect(buckets[12]).toEqual(["a", "b"]);
    expect(buckets[1]).toBeUndefined();
  });
});
