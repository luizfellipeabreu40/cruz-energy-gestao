import { describe, expect, it } from "vitest";
import { parseEquatorialText } from "@/domain/parse-bill";
import { billBifasico, billMonofasico, billTrifasico } from "../fixtures/equatorial-nf3e";

describe("leitura da NF3e da Equatorial Goiás", () => {
  it("lê a fatura bifásica com consumo não compensado, SCEE e GD II", () => {
    const bill = parseEquatorialText(billBifasico);
    expect(bill.utility).toBe("equatorialgo");
    expect(bill.confidence).toBeGreaterThanOrEqual(0.8);
    expect(bill.installationNumber).toBe("10020030011");
    expect(bill.holder).toBe("MARIA DEMONSTRACAO ALFA");
    expect(bill.document).toBe("529.982.247-25");
    expect(bill.city).toBe("GOIANIA");
    expect(bill.zip).toBe("74010000");
    expect(bill.connectionType).toBe(2);
    expect(bill.modality).toBe("B1");
    expect(bill.referenceMonth).toBe("2026-10-01");
    expect(bill.dueDate).toBe("2026-11-20");
    expect(bill.accountValue).toBe(186);
    expect(bill.previousReadingDate).toBe("2026-10-01");
    expect(bill.currentReadingDate).toBe("2026-11-01");
    expect(bill.nextReadingDate).toBe("2026-12-05");
    expect(bill.hfp.uncompensatedKwh).toBe(100);
    expect(bill.hfp.compensatedKwh).toBe(200);
    expect(bill.hfp.consumptionKwh).toBe(300);
    expect(bill.hfp.fullTariff).toBeCloseTo(1.2, 5);
    expect(bill.hfp.sceeTariff).toBeCloseTo(0.8, 5);
    expect(bill.hfp.injectionTariff).toBeCloseTo(0.75, 5);
    expect(bill.hfp.creditBalanceKwh).toBe(0);
    expect(bill.creditReceivedKwh).toBe(200);
    expect(bill.rateioPercent).toBe(10);
    expect(bill.generatorUnitNumber).toBe("000111222333444");
    expect(bill.generatorCycleKwh).toBe(1000);
    expect(bill.publicLighting).toBe(20);
    expect(bill.fines).toBe(4);
    expect(bill.interest).toBe(2);
    expect(bill.gdParcelValue).toBe(30);
    expect(bill.gdParcelKwh).toBe(200);
    expect(bill.gdBenefitNet).toBe(-90);
    expect(bill.taxes?.icms).toBe(19);
    expect(bill.taxes?.cofins).toBe(10);
    expect(bill.taxes?.pis).toBe(2);
    expect(bill.barCode).toContain("00000000018600");
    expect(bill.pix).toContain("MOCKPIX");
    expect(bill.controversialValue).toBe(12.5);
    expect(bill.fineItems?.[0]?.description).toBe("Multa 09/2026");
  });

  it("lê a fatura trifásica só com consumo SCEE e saldo de crédito", () => {
    const bill = parseEquatorialText(billTrifasico);
    expect(bill.connectionType).toBe(3);
    expect(bill.modality).toBe("B3");
    expect(bill.holder).toBe("COMERCIAL BETA DEMONSTRACAO LTDA");
    expect(bill.document).toBe("11.444.777/0001-61");
    expect(bill.installationNumber).toBe("20030040022");
    expect(bill.referenceMonth).toBe("2026-11-01");
    expect(bill.accountValue).toBe(75.5);
    expect(bill.dueDate).toBe("2026-12-15");
    expect(bill.hfp.uncompensatedKwh).toBeNull();
    expect(bill.hfp.compensatedKwh).toBe(400);
    expect(bill.hfp.consumptionKwh).toBe(400);
    expect(bill.hfp.fullTariff).toBeCloseTo(0.5, 5);
    expect(bill.hfp.creditBalanceKwh).toBe(40);
    expect(bill.creditReceivedKwh).toBe(400);
    expect(bill.rateioPercent).toBe(0.5);
    expect(bill.publicLighting).toBe(15.5);
    expect(bill.gdParcelValue).toBe(40);
    expect(bill.fines).toBeNull();
  });

  it("lê a fatura monofásica quando a injeção vem depois do benefício", () => {
    const bill = parseEquatorialText(billMonofasico);
    expect(bill.connectionType).toBe(1);
    expect(bill.modality).toBe("B1");
    expect(bill.installationNumber).toBe("30040050033");
    expect(bill.city).toBe("ANAPOLIS");
    expect(bill.referenceMonth).toBe("2026-12-01");
    expect(bill.dueDate).toBe("2027-01-10");
    expect(bill.accountValue).toBe(57.2);
    expect(bill.hfp.uncompensatedKwh).toBe(50);
    expect(bill.hfp.compensatedKwh).toBe(80);
    expect(bill.hfp.consumptionKwh).toBe(130);
    expect(bill.hfp.injectionKwh).toBeNull();
    expect(bill.publicLighting).toBe(12);
    expect(bill.gdParcelTariff).toBeCloseTo(0.09, 5);
    expect(bill.gdParcelValue).toBe(7.2);
    expect(bill.rateioPercent).toBe(6.5);
    expect(bill.notes.join(" ")).toMatch(/HFP/);
  });

  it("lê saldo, rateio e crédito com os espaços duplos do pdf-parse", () => {
    const text = billBifasico
      .replace("INFORMAÇÕES DO SCEE:", "INFORMAÇÕES  DO  SCEE:")
      .replace("GERAÇÃO CICLO", "GERAÇÃO  CICLO")
      .replace("CRÉDITO RECEBIDO KWH", "CRÉDITO  RECEBIDO  KWH")
      .replace("SALDO KWH:", "SALDO  KWH:")
      .replace("CADASTRO RATEIO GERAÇÃO:", "CADASTRO  RATEIO  GERAÇÃO:");
    const bill = parseEquatorialText(text);
    expect(bill.hfp.creditBalanceKwh).toBe(0);
    expect(bill.creditReceivedKwh).toBe(200);
    expect(bill.generatorCycleKwh).toBe(1000);
    expect(bill.rateioPercent).toBe(10);
    expect(bill.generatorUnitNumber).toBe("000111222333444");
  });

  it("guarda a alíquota quando o valor do ICMS vem ilegível", () => {
    const bill = parseEquatorialText(billTrifasico.replace("ICMS19%50,009,50", "ICMS19%12,34,56"));
    expect(bill.taxes?.icmsRate).toBe(19);
    expect(bill.taxes?.icms).toBeUndefined();
    expect(bill.taxes?.cofins).toBe(3.78);
  });
});
