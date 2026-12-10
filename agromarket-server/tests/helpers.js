import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app.js";
export const uniqueEmail = (prefix = "user") =>
  `${prefix}-${randomUUID()}@test.kz`;
export async function getUserToken() {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Покупатель", email: uniqueEmail(), password: "Test12345!" })
    .expect(201);
  return res.body.token;
}
export async function getAdminToken() {
  const res = await request(app)
    .post("/api/auth/login")
    .send({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    })
    .expect(200);
  return res.body.token;
}
export const bearer = (token) => `Bearer ${token}`;

// --- ЛР13: помощники для тестов заказов ---
// Покупатель: токен + данные пользователя (id нужен, чтобы считать его заказы в базе)
export async function registerBuyer(name = "Покупатель") {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name, email: uniqueEmail("buyer"), password: "Test12345!" })
    .expect(201);
  return { token: res.body.token, user: res.body.user };
}
// Свой товар на каждый тест: не зависим от остатков сида и других тестов
export async function createProduct(adminToken, { stock, price = 3500, name } = {}) {
  const res = await request(app)
    .post("/api/products")
    .set("Authorization", bearer(adminToken))
    .send({ name: name ?? `Тест ${randomUUID().slice(0, 8)}`, price, unit: "шт.", stock })
    .expect(201);
  return res.body;
}
export async function stockOf(id) {
  const res = await request(app).get(`/api/products/${id}`).expect(200);
  return res.body.stock;
}

// --- ЛР14: помощники для тестов отзывов ---
// Покупатель реально покупает товар через API: отзыв разрешён только после такого заказа.
// Возвращает ответ с заказом (id нужен, чтобы потом отменить его)
export async function buyProduct(buyer, product, quantity = 1) {
  const res = await request(app)
    .post("/api/shop-orders")
    .set("Authorization", bearer(buyer.token))
    .send({
      items: [{ productId: product.id, quantity }],
      address: "Астана, ул. Женис, 62",
    })
    .expect(201);
  return res.body;
}
