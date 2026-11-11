import { expect, test } from "@playwright/test";

test("entra, vê a usina, abre a cobrança e marca como paga", async ({ page }) => {
  await page.goto("/login");
  await page.getByTestId("login-email").fill("marina.owner@cruzenergy.demo");
  await page.getByTestId("login-password").fill("cruz-demo");
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: "Painel da operação" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Usina Sol Nascente" })).toBeVisible();

  await page.goto("/regras");
  await expect(page.getByRole("heading", { name: "Boleto único", exact: true })).toBeVisible();
  await expect(page.getByText("1.17355600").first()).toBeVisible();

  await page.goto("/cobrancas");
  await page.getByTestId("charge-1001").click();
  await expect(page.getByTestId("total-a-pagar")).toContainText("606,70");
  await expect(page.getByText("Desconto GD II")).toBeVisible();
  await expect(page.getByText("Fatura da concessionária")).toBeVisible();
  await page.getByTestId("mark-paid").click();
  await expect(page.getByText("Pago").first()).toBeVisible();
  await expect(page.getByText(/Comissão R\$\s*30,34/)).toBeVisible();
});

test("as telas principais abrem", async ({ page }) => {
  await page.goto("/login");
  await page.getByTestId("login-email").fill("marina.owner@cruzenergy.demo");
  await page.getByTestId("login-password").fill("cruz-demo");
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: "Painel da operação" })).toBeVisible();
  for (const path of ["/usinas", "/usinas/mapa", "/unidades", "/unidades/distribuicao", "/clientes", "/clientes/segmentos", "/faturas", "/cobrancas/links", "/regras", "/relatorios", "/negocios", "/tarefas", "/chamados", "/automacoes", "/inbox", "/configuracoes"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(500);
    await expect(page.getByRole("heading").first()).toBeVisible();
  }
});

test("tela de geração separa apto e já cobrado", async ({ page }) => {
  await page.goto("/login");
  await page.getByTestId("login-email").fill("marina.owner@cruzenergy.demo");
  await page.getByTestId("login-password").fill("cruz-demo");
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: "Painel da operação" })).toBeVisible();
  await page.goto("/cobrancas/gerar");
  await expect(page.getByText("Já cobrado").first()).toBeVisible();
  await expect(page.getByText("Maria Demonstração Alfa").first()).toBeVisible();
});
