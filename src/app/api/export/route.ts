import ExcelJS from "exceljs";
import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { charges, consumerUnits, customers, energyBills, plants } from "@/db/schema";
import { readSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  const entity = new URL(request.url).searchParams.get("entity") || "clientes";
  const org = session.organizationId;
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(entity);
  if (entity === "usinas") {
    sheet.addRow(["Nome", "Cidade", "kWp", "Plano", "Status", "PR"]);
    for (const plant of await db().select().from(plants).where(and(eq(plants.organizationId, org), isNull(plants.deletedAt)))) {
      sheet.addRow([plant.name, plant.city, plant.powerKwp, plant.plan, plant.status, plant.performanceRatioMonth]);
    }
  } else if (entity === "ucs") {
    sheet.addRow(["Numero UC", "Nome", "Desconto", "Compensacao", "Contrato"]);
    for (const uc of await db().select().from(consumerUnits).where(and(eq(consumerUnits.organizationId, org), isNull(consumerUnits.deletedAt)))) {
      sheet.addRow([uc.numeroInstalacao, uc.nome, uc.discountPercentage, uc.compensationPercentage, uc.contractStart]);
    }
  } else if (entity === "faturas") {
    sheet.addRow(["UC", "Referencia", "Valor", "Status", "Origem"]);
    for (const bill of await db().select().from(energyBills).where(eq(energyBills.organizationId, org))) {
      sheet.addRow([bill.installationNumber, bill.referenceMonth, bill.accountValue, bill.status, bill.source]);
    }
  } else if (entity === "cobrancas") {
    sheet.addRow(["Numero", "Mes", "Valor", "Status", "Vencimento", "Regra"]);
    for (const charge of await db().select().from(charges).where(eq(charges.organizationId, org))) {
      sheet.addRow([charge.numberBilling, charge.monthReference, charge.amount, charge.status, charge.dueDate, charge.appliedRuleName]);
    }
  } else {
    sheet.addRow(["Nome", "Email", "Telefone", "Documento", "Cidade"]);
    for (const customer of await db().select().from(customers).where(eq(customers.organizationId, org))) {
      sheet.addRow([customer.name, customer.email, customer.phone, customer.cpf || customer.cnpj, customer.city]);
    }
  }
  const buffer = await book.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${entity}.xlsx"`,
    },
  });
}
