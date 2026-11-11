import { expect, test } from "@playwright/test";

async function enter(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByTestId("login-email").fill("marina.owner@cruzenergy.demo");
  await page.getByTestId("login-password").fill("cruz-demo");
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: "Painel da operação" })).toBeVisible({ timeout: 20_000 });
}

test("cria uma usina com os campos do formulário", async ({ page }) => {
  await enter(page);
  await page.goto("/usinas/nova");
  const plantName = `Usina Teste Lago ${Date.now()}`;
  await page.getByTestId("plant-name").fill(plantName);
  await page.getByTestId("plant-kwp").fill("12.5");
  await page.locator("input[name=city]").fill("Goiânia");
  await page.locator("input[name=estimate_0]").fill("400");
  await page.getByTestId("plant-save").click();
  await expect(page.getByRole("heading", { name: plantName })).toBeVisible({ timeout: 20_000 });
  await page.goto("/usinas");
  await expect(page.getByRole("link", { name: plantName })).toBeVisible();
});

test("edita um grupo de regras campo a campo", async ({ page }) => {
  await enter(page);
  await page.goto("/regras");
  await page.getByTestId("edit-rule-Boleto único").click();
  await page.locator("textarea[name=description]").fill("Grupo ajustado no teste");
  await page.getByTestId("rule-save").click();
  await expect(page.getByText("Grupo ajustado no teste")).toBeVisible();
});

test("mostra o quadro de clientes", async ({ page }) => {
  await enter(page);
  await page.goto("/clientes/quadro");
  await expect(page.getByTestId("customer-board")).toBeVisible();
  await expect(page.getByRole("link", { name: "Maria Demonstração Alfa" })).toBeVisible();
});

test("mescla dois clientes e desfaz", async ({ page }) => {
  const stamp = Date.now();
  const origin = `Cliente Origem ${stamp}`;
  const target = `Cliente Destino ${stamp}`;
  await enter(page);
  await page.goto("/clientes/novo");
  await page.locator("input[name=name]").fill(origin);
  await page.locator("input[name=email]").fill(`origem${stamp}@demo.local`);
  await page.locator("input[name=phone]").fill("62900000001");
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByRole("heading", { name: origin })).toBeVisible({ timeout: 20_000 });

  await page.goto("/clientes/novo");
  await page.locator("input[name=name]").fill(target);
  await page.locator("input[name=email]").fill(`destino${stamp}@demo.local`);
  await page.locator("input[name=phone]").fill("62900000002");
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByRole("heading", { name: target })).toBeVisible({ timeout: 20_000 });

  await page.goto("/clientes");
  await page.getByRole("link", { name: origin }).click();
  await page.locator("select[name=targetId]").selectOption({ label: target });
  await page.getByTestId("merge-customer").click();
  await expect(page.getByRole("heading", { name: target })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(`${origin} foi mesclado aqui.`)).toBeVisible();
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByRole("heading", { name: origin })).toBeVisible();
});
