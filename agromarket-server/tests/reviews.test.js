// tests/reviews.test.js — отзывы на товары (ЛР14).
// Названия тестов формулируют ПРАВИЛА из критериев приёмки issue, а не повторяют код.
import { beforeAll, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";
import { pool } from "../db/pool.js";
import { validateReview } from "../routes/reviews.js";
import {
  getAdminToken,
  registerBuyer,
  createProduct,
  buyProduct,
  bearer,
} from "./helpers.js";

let admin;
beforeAll(async () => {
  admin = await getAdminToken();
});

const postReview = (buyer, productId, body) =>
  request(app)
    .post(`/api/products/${productId}/reviews`)
    .set("Authorization", bearer(buyer.token))
    .send(body);
const getReviews = (productId, token) => {
  const req = request(app).get(`/api/products/${productId}/reviews`);
  return token ? req.set("Authorization", bearer(token)) : req;
};
const delReview = (token, id) =>
  request(app).delete(`/api/reviews/${id}`).set("Authorization", bearer(token));
const reviewsInDb = async (productId) =>
  Number(
    (await pool.query("SELECT count(*) FROM reviews WHERE product_id = $1", [productId])).rows[0]
      .count,
  );

// Критерий 1: отзыв оставляет только покупатель товара
describe("POST /api/products/:id/reviews — кто может писать", () => {
  it("покупатель товара оставляет отзыв: 201, имя автора, оценка и текст сохранены", async () => {
    const buyer = await registerBuyer("Айгерим");
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    const res = await postReview(buyer, honey.id, { rating: 5, text: "  Очень вкусный мёд  " });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      rating: 5,
      text: "Очень вкусный мёд", // пробелы по краям обрезаны
      authorName: "Айгерим",
      mine: true,
    });
    expect(await reviewsInDb(honey.id)).toBe(1);
  });

  it("не покупал товар — 403, и в базе ничего не появилось", async () => {
    const stranger = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    const res = await postReview(stranger, honey.id, { rating: 5 });
    expect(res.status).toBe(403);
    expect(await reviewsInDb(honey.id)).toBe(0);
  });

  it("купил ДРУГОЙ товар — на этот отзыв писать нельзя (403)", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    const potato = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, potato);
    await postReview(buyer, honey.id, { rating: 4 }).expect(403);
  });

  it("заказ отменён — права на отзыв нет (403)", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    const order = await buyProduct(buyer, honey);
    await request(app)
      .post(`/api/shop-orders/${order.id}/cancel`)
      .set("Authorization", bearer(buyer.token))
      .expect(200);
    await postReview(buyer, honey.id, { rating: 5 }).expect(403);
  });

  it("чужой заказ не даёт права: покупал один, пишет другой — 403", async () => {
    const buyer = await registerBuyer();
    const other = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    await postReview(other, honey.id, { rating: 1, text: "Не покупал, но ругаю" }).expect(403);
  });

  it("без токена — 401", async () => {
    const honey = await createProduct(admin, { stock: 5 });
    await request(app).post(`/api/products/${honey.id}/reviews`).send({ rating: 5 }).expect(401);
  });

  it("несуществующий товар и мусорный id — 404, а не 500", async () => {
    const buyer = await registerBuyer();
    await postReview(buyer, 2147483000, { rating: 5 }).expect(404);
    await postReview(buyer, "abc", { rating: 5 }).expect(404);
    await postReview(buyer, 0, { rating: 5 }).expect(404);
  });
});

// Критерий 2: неверные данные → 400
describe("POST /api/products/:id/reviews — проверка данных", () => {
  it("оценка вне 1–5, дробная или строкой — 400 с details, и отзыв не создаётся", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    for (const rating of [0, 6, -1, 4.5, "5", null, undefined]) {
      const res = await postReview(buyer, honey.id, { rating, text: "ок" });
      expect(res.status, `rating=${rating}`).toBe(400);
      expect(res.body.details[0]).toMatchObject({ field: "rating" });
    }
    expect(await reviewsInDb(honey.id)).toBe(0);
  });

  it("текст длиннее 500 символов — 400, ровно 500 — можно", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    const tooLong = await postReview(buyer, honey.id, { rating: 5, text: "а".repeat(501) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.details[0]).toMatchObject({ field: "text" });
    await postReview(buyer, honey.id, { rating: 5, text: "а".repeat(500) }).expect(201);
  });

  it("текст не строка — 400; текст можно не указывать вовсе", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    await postReview(buyer, honey.id, { rating: 5, text: { a: 1 } }).expect(400);
    const res = await postReview(buyer, honey.id, { rating: 3 });
    expect(res.status).toBe(201);
    expect(res.body.text).toBe("");
  });
});

// Критерий 3: один отзыв на товар от одного покупателя
describe("один отзыв на товар (UNIQUE)", () => {
  it("второй отзыв того же покупателя — 409, в базе остаётся первый", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    await postReview(buyer, honey.id, { rating: 5, text: "Первый" }).expect(201);
    const second = await postReview(buyer, honey.id, { rating: 1, text: "Второй" });
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/уже оставили/);
    const { rows } = await pool.query("SELECT rating, text FROM reviews WHERE product_id = $1", [
      honey.id,
    ]);
    expect(rows).toEqual([{ rating: 5, text: "Первый" }]);
  });

  it("гонка: два одновременных отзыва — один 201 и один 409, а не два отзыва или 500", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    const results = await Promise.all([
      postReview(buyer, honey.id, { rating: 5 }),
      postReview(buyer, honey.id, { rating: 4 }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await reviewsInDb(honey.id)).toBe(1);
  });
});

// Критерий 4: публичный список, среднее, количество
describe("GET /api/products/:id/reviews", () => {
  it("у товара без отзывов — пустой список, count 0, average null", async () => {
    const honey = await createProduct(admin, { stock: 5 });
    const res = await getReviews(honey.id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ average: null, count: 0, canReview: false, items: [] });
  });

  it("среднее и количество считает база; email авторов в ответ не попадает", async () => {
    const honey = await createProduct(admin, { stock: 10 });
    for (const [name, rating] of [["Айгерим", 5], ["Данияр", 4], ["Мадина", 4]]) {
      const buyer = await registerBuyer(name);
      await buyProduct(buyer, honey);
      await postReview(buyer, honey.id, { rating, text: `Отзыв ${name}` }).expect(201);
    }
    const res = await getReviews(honey.id); // гость
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(3);
    expect(res.body.average).toBe(4.3); // (5+4+4)/3 = 4.33…, округлено до десятых
    expect(res.body.items).toHaveLength(3);
    expect(res.body.items[0]).toHaveProperty("authorName");
    expect(res.body.items.every((r) => r.mine === false)).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/@test\.kz/);
  });

  it("canReview: true у покупателя без отзыва; false у чужого и у автора уже написанного отзыва", async () => {
    const buyer = await registerBuyer();
    const stranger = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    expect((await getReviews(honey.id, buyer.token)).body.canReview).toBe(true);
    expect((await getReviews(honey.id, stranger.token)).body.canReview).toBe(false);
    expect((await getReviews(honey.id)).body.canReview).toBe(false);
    await postReview(buyer, honey.id, { rating: 5 }).expect(201);
    const after = await getReviews(honey.id, buyer.token);
    expect(after.body.canReview).toBe(false);
    expect(after.body.items[0].mine).toBe(true); // свой отзыв помечен
  });

  it("битый токен не ломает публичный список — отвечает как гостю", async () => {
    const honey = await createProduct(admin, { stock: 5 });
    await request(app)
      .get(`/api/products/${honey.id}/reviews`)
      .set("Authorization", "Bearer not-a-token")
      .expect(200);
  });

  it("несуществующий товар — 404", async () => {
    await getReviews(2147483000).expect(404);
    await getReviews("abc").expect(404);
  });
});

// Критерий 5: удаление — своё, а у администратора любое
describe("DELETE /api/reviews/:id", () => {
  async function reviewed() {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await buyProduct(buyer, honey);
    const res = await postReview(buyer, honey.id, { rating: 3 }).expect(201);
    return { buyer, honey, id: res.body.id };
  }

  it("автор удаляет свой отзыв — 204, отзыва больше нет", async () => {
    const { buyer, honey, id } = await reviewed();
    await delReview(buyer.token, id).expect(204);
    expect(await reviewsInDb(honey.id)).toBe(0);
  });

  it("чужой отзыв удалить нельзя — 404, и отзыв остаётся (IDOR)", async () => {
    const { honey, id } = await reviewed();
    const other = await registerBuyer();
    await delReview(other.token, id).expect(404);
    expect(await reviewsInDb(honey.id)).toBe(1);
  });

  it("администратор удаляет любой отзыв (модерация)", async () => {
    const { honey, id } = await reviewed();
    await delReview(admin, id).expect(204);
    expect(await reviewsInDb(honey.id)).toBe(0);
  });

  it("без токена — 401; несуществующий и мусорный id — 404", async () => {
    await request(app).delete("/api/reviews/1").expect(401);
    const buyer = await registerBuyer();
    await delReview(buyer.token, 2147483000).expect(404);
    await delReview(buyer.token, "abc").expect(404);
  });

  it("после удаления отзыва покупатель снова может написать новый", async () => {
    const { buyer, honey, id } = await reviewed();
    await delReview(buyer.token, id).expect(204);
    await postReview(buyer, honey.id, { rating: 5 }).expect(201);
  });
});

// Критерий 6: правила держит и база, даже в обход API
describe("ограничения в базе (в обход API)", () => {
  it("CHECK: оценка 6 и текст в 501 символ отклоняются самой базой", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    const insert = (rating, text) =>
      pool.query("INSERT INTO reviews (product_id, user_id, rating, text) VALUES ($1, $2, $3, $4)", [
        honey.id,
        buyer.user.id,
        rating,
        text,
      ]);
    await expect(insert(6, "")).rejects.toMatchObject({ code: "23514" });
    await expect(insert(5, "а".repeat(501))).rejects.toMatchObject({ code: "23514" });
  });

  it("UNIQUE: дубль (товар, пользователь) отклоняется базой", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    const insert = () =>
      pool.query("INSERT INTO reviews (product_id, user_id, rating) VALUES ($1, $2, 5)", [
        honey.id,
        buyer.user.id,
      ]);
    await insert();
    await expect(insert()).rejects.toMatchObject({ code: "23505" });
  });

  it("удаление товара удаляет его отзывы (ON DELETE CASCADE)", async () => {
    const buyer = await registerBuyer();
    const honey = await createProduct(admin, { stock: 5 });
    await pool.query("INSERT INTO reviews (product_id, user_id, rating) VALUES ($1, $2, 5)", [
      honey.id,
      buyer.user.id,
    ]);
    await request(app)
      .delete(`/api/products/${honey.id}`)
      .set("Authorization", bearer(admin))
      .expect(204);
    expect(await reviewsInDb(honey.id)).toBe(0);
  });
});

// Чистая функция проверки — unit-тест без сервера и базы
describe("validateReview", () => {
  it("принимает оценку 1…5 и обрезает пробелы в тексте", () => {
    expect(validateReview({ rating: 1, text: " ок " })).toEqual({ details: [], rating: 1, text: "ок" });
    expect(validateReview({ rating: 5 }).details).toEqual([]);
  });
  it("тело не объект — ошибка по оценке, без исключения", () => {
    expect(validateReview(undefined).details[0].field).toBe("rating");
    expect(validateReview(null).details[0].field).toBe("rating");
  });
});
