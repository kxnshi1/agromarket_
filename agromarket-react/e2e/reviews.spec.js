import { test, expect } from "@playwright/test";

// Главный путь фичи «Отзывы» (ЛР14): регистрация → покупка → отзыв → он виден в карточке.
// Создаёт пользователя, заказ и отзыв, списывает остаток — запускать ТОЛЬКО на локальном API
// с базой для разработки. На продакшене — только @smoke (сценарий ниже его не использует).
test("покупатель после заказа оставляет отзыв на товар", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `reviewer${Date.now()}@test.kz`;
  await page.goto("/");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  const panel = page.getByRole("region", { name: "Регистрация" });
  await panel.getByLabel("Имя", { exact: true }).fill("E2E Рецензент");
  await panel.getByLabel("Email").fill(email);
  await panel.getByLabel("Пароль").fill("12345678");
  await panel.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page.getByText("Вы вошли как E2E Рецензент (user)")).toBeVisible();

  // покупаем первый товар, который есть в наличии (как в e2e/order.spec.js)
  const card = page
    .getByTestId("product-card")
    .filter({ has: page.getByRole("button", { name: "В корзину", disabled: false }) })
    .first();
  await expect(card).toBeVisible({ timeout: 70_000 });
  const name = (await card.getByRole("heading").innerText()).trim();
  await card.getByRole("button", { name: "В корзину" }).click();
  await page.getByRole("button", { name: "Товаров в корзине: 1" }).click();
  await page.getByLabel(/адрес доставки/i).fill("Астана, ул. Женис, 62");
  await page.getByRole("button", { name: /оформить заказ/i }).click();
  await expect(page.getByRole("status").filter({ hasText: /заказ №\d+ оформлен/i })).toBeVisible();

  // назад в каталог и открываем отзывы купленного товара
  await page.getByRole("link", { name: "Каталог", exact: true }).click();
  const bought = page.getByTestId("product-card").filter({ hasText: name }).first();
  await bought.getByRole("button", { name: /^Отзывы/ }).click();
  await bought.getByLabel("Оценка", { exact: true }).selectOption("4");
  await bought.getByLabel("Ваш отзыв").fill("Свежий, привезли вовремя");
  await bought.getByRole("button", { name: "Отправить отзыв" }).click();

  await expect(bought.getByTestId("review").filter({ hasText: "Свежий, привезли вовремя" })).toBeVisible();
  await expect(bought.getByTestId("reviews-summary")).toContainText("4 из 5");
  await expect(bought.getByRole("button", { name: "Отправить отзыв" })).toHaveCount(0); // второй отзыв писать нельзя
});
