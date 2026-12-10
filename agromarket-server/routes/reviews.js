// routes/reviews.js — отзывы на товары (ЛР14).
// Правило: отзыв может оставить только покупатель, у которого есть НЕ отменённый заказ с этим товаром.
// Подключён в app.js как app.use("/api", reviewsRouter), поэтому пути ниже полные.
import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";

const router = Router();
const MAX_INT = 2147483647; // предел integer в PostgreSQL
const MAX_TEXT = 500;

// id из адреса: «abc», 0, -1 и 99999999999 — просто «не найдено», а не ошибка базы (22P02/22003 → 500)
const parseId = (raw) => {
  const id = Number(raw);
  return Number.isInteger(id) && id >= 1 && id <= MAX_INT ? id : null;
};

// Ручная проверка тела (в проекте нет zod). Формат ошибки — как в ЛР11/ЛР13: { error, details }
export function validateReview(body) {
  const details = [];
  const { rating, text } = body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    details.push({ field: "rating", message: "Оценка — целое число от 1 до 5" });
  let clean = "";
  if (text !== undefined && text !== null) {
    if (typeof text !== "string")
      details.push({ field: "text", message: "Текст отзыва должен быть строкой" });
    else {
      clean = text.trim();
      if (clean.length > MAX_TEXT)
        details.push({ field: "text", message: `Не больше ${MAX_TEXT} символов` });
    }
  }
  return { details, rating, text: clean };
}

// Покупал ли пользователь этот товар (заказ не отменён). Один запрос EXISTS, значения — параметрами
const hasPurchased = async (userId, productId) =>
  (
    await pool.query(
      `SELECT EXISTS (
         SELECT 1 FROM shop_orders o
           JOIN shop_order_items i ON i.order_id = o.id
          WHERE o.buyer_id = $1 AND i.product_id = $2 AND o.status <> 'cancelled'
       ) AS ok`,
      [userId, productId],
    )
  ).rows[0].ok;

// GET /api/products/:productId/reviews — публичный список, среднее и «можно ли мне писать»
router.get("/products/:productId/reviews", optionalAuth, async (req, res, next) => {
  const productId = parseId(req.params.productId);
  if (!productId) return res.status(404).json({ error: "Товар не найден" });
  try {
    const { rowCount } = await pool.query("SELECT 1 FROM products WHERE id = $1", [productId]);
    if (!rowCount) return res.status(404).json({ error: "Товар не найден" });

    const userId = req.user?.id ?? null;
    const [list, stats] = await Promise.all([
      // email автора в ответ не попадает — только имя
      pool.query(
        `SELECT r.id, r.rating, r.text, r.created_at, u.name AS "authorName",
                COALESCE(r.user_id = $2::int, false) AS mine
           FROM reviews r JOIN users u ON u.id = r.user_id
          WHERE r.product_id = $1
          ORDER BY r.created_at DESC, r.id DESC
          LIMIT 100`,
        [productId, userId],
      ),
      pool.query(
        "SELECT count(*)::int AS count, round(avg(rating), 1)::float8 AS average FROM reviews WHERE product_id = $1",
        [productId],
      ),
    ]);

    // canReview — для интерфейса: показывать ли форму. Настоящая защита — в POST ниже
    let canReview = false;
    if (userId && !list.rows.some((r) => r.mine)) canReview = await hasPurchased(userId, productId);

    res.json({
      average: stats.rows[0].average, // null, если отзывов нет
      count: stats.rows[0].count,
      canReview,
      items: list.rows,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/:productId/reviews — оставить отзыв (только покупатель товара)
router.post("/products/:productId/reviews", requireAuth, async (req, res, next) => {
  const productId = parseId(req.params.productId);
  if (!productId) return res.status(404).json({ error: "Товар не найден" });

  const { details, rating, text } = validateReview(req.body);
  if (details.length > 0)
    return res.status(400).json({ error: "Некорректные данные отзыва", details });

  try {
    const { rowCount } = await pool.query("SELECT 1 FROM products WHERE id = $1", [productId]);
    if (!rowCount) return res.status(404).json({ error: "Товар не найден" });

    if (!(await hasPurchased(req.user.id, productId)))
      return res.status(403).json({ error: "Отзыв может оставить только покупатель этого товара" });

    try {
      const {
        rows: [review],
      } = await pool.query(
        `INSERT INTO reviews (product_id, user_id, rating, text) VALUES ($1, $2, $3, $4)
         RETURNING id, rating, text, created_at`,
        [productId, req.user.id, rating, text],
      );
      const {
        rows: [author],
      } = await pool.query("SELECT name FROM users WHERE id = $1", [req.user.id]);
      res.status(201).json({ ...review, authorName: author.name, mine: true });
    } catch (err) {
      // SELECT «есть ли уже отзыв» перед INSERT ненадёжен (два клика одновременно),
      // а UNIQUE (product_id, user_id) в базе срабатывает всегда
      if (err.code === "23505")
        return res.status(409).json({ error: "Вы уже оставили отзыв на этот товар" });
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

// DELETE /api/reviews/:id — автор удаляет свой отзыв, администратор — любой
router.delete("/reviews/:id", requireAuth, async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "Отзыв не найден" });
  try {
    // проверка владельца прямо в SQL: нет зазора между «проверил» и «удалил».
    // Чужой отзыв — тоже 404, а не 403: не сообщаем постороннему, что такой отзыв есть
    const { rowCount } = await pool.query(
      "DELETE FROM reviews WHERE id = $1 AND ($2::boolean OR user_id = $3)",
      [id, req.user.role === "admin", req.user.id],
    );
    if (!rowCount) return res.status(404).json({ error: "Отзыв не найден" });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
