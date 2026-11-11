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

describe("quadro de clientes e mesclagem", () => {
  it("deriva a coluna e respeita a escolha manual", () => {
    expect(customerColumn({}, ["vencido", "aguardando"])).toBe("Inadimplente");
    expect(customerColumn({}, ["aguardando"])).toBe("Em cobrança");
    expect(customerColumn({}, [])).toBe("Novo");
    expect(customerColumn({ quadro: "Encerrado" }, ["vencido"])).toBe("Encerrado");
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
