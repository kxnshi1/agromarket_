import express from "express";
import helmet from "helmet";
import authRouter from "./routes/auth.js";
import cors from "cors";
import { pool } from "./db/pool.js";
import { logger } from "./middleware/logger.js";
import { errorHandler } from "./middleware/errorHandler.js";
import productsRouter from "./routes/products.js";
import ordersRouter from "./routes/orders.js";
import shopOrdersRouter from "./routes/shopOrders.js";
import categoriesRouter from "./routes/categories.js";
import reviewsRouter from "./routes/reviews.js";
const app = express();

// Версия = первые 7 символов коммита. Render сам кладёт SHA в RENDER_GIT_COMMIT
const VERSION = (process.env.RENDER_GIT_COMMIT || "local").slice(0, 7);

// На Render запрос приходит через прокси-балансировщик. Без этой строки
// req.ip — адрес прокси, и лимит попыток входа (429) считал бы
// ВСЕХ пользователей одним человеком
app.set("trust proxy", 1);

app.use(helmet());

// CORS_ORIGIN может содержать несколько адресов через запятую:
// https://agromarket-ЛОГИН.vercel.app,http://localhost:5173
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins }));

app.use(express.json({ limit: "10kb" }));
if (process.env.NODE_ENV !== "test") app.use(logger);
app.get("/", (req, res) => res.send("АгроМаркет API работает"));

// Health-check: хостинг и smoke-тест спрашивают «ты жив?».
// Отвечаем «да», только если отвечает и база
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      status: "ok",
      db: "ok",
      version: VERSION,
      time: new Date().toISOString(),
    });
  } catch (err) {
    console.error("health: база недоступна —", err.message);
    res
      .status(503)
      .json({ status: "error", db: "unavailable", version: VERSION });
  }
});
app.get("/api/about", (req, res) =>
  res.json({ name: "АгроМаркет", version: "1.2", author: "Студент 2 курса" }),
);
app.use("/api/auth", authRouter);
app.use("/api/products", productsRouter);
app.use("/api/orders", ordersRouter); // оптовые заявки с формы (ЛР7)
app.use("/api/shop-orders", shopOrdersRouter); // заказы корзины (ЛР13)
app.use("/api/categories", categoriesRouter);
app.use("/api", reviewsRouter); // отзывы на товары (ЛР14): /products/:id/reviews и /reviews/:id
app.use((req, res) =>
  res
    .status(404)
    .json({ error: `Маршрут ${req.method} ${req.originalUrl} не найден` }),
);
app.use(errorHandler);
export default app;
