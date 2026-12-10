import { http, HttpResponse } from "msw";

// Формат — как у настоящего API проекта: GET /api/products отдаёт МАССИВ строк
// из таблицы products, вход отдаёт { user, token }, ошибки — { error: "..." }
export const products = [
  {
    id: 1,
    name: "Мёд алтайский",
    category: "Мёд",
    price: 4500,
    unit: "кг",
    image: "/images/honey.svg",
    stock: 5,
  },
  {
    id: 2,
    name: "Картофель молодой",
    category: "Овощи",
    price: 550,
    unit: "кг",
    image: "/images/potato.svg",
    stock: 3,
  },
];

export const adminUser = {
  id: 7,
  name: "Айгерим",
  email: "admin@agro.kz",
  role: "admin",
};

// '*' в начале — подходит любой адрес API (localhost:3000, Render ...)
export const handlers = [
  http.get("*/api/products", ({ request }) => {
    const search = new URL(request.url).searchParams.get("search") ?? "";
    const q = search.toLowerCase();
    return HttpResponse.json(
      products.filter((p) => p.name.toLowerCase().includes(q)),
    );
  }),

  http.post("*/api/auth/login", async ({ request }) => {
    const { email, password } = await request.json();
    if (password === "secret123") {
      return HttpResponse.json({
        token: "test-token",
        user: { ...adminUser, email },
      });
    }
    return HttpResponse.json(
      { error: "Неверный email или пароль" },
      { status: 401 },
    );
  }),

  http.get("*/api/auth/me", ({ request }) => {
    if (request.headers.get("Authorization") === "Bearer test-token")
      return HttpResponse.json(adminUser);
    return HttpResponse.json(
      { error: "Недействительный токен" },
      { status: 401 },
    );
  }),

  http.post("*/api/orders", () => HttpResponse.json({ id: 5 }, { status: 201 })),

  // --- ЛР14: отзывы. Ответы — ровно как в API-контракте из issue ---
  http.get("*/api/products/:id/reviews", () =>
    HttpResponse.json({
      average: 4.5,
      count: 2,
      canReview: false,
      items: [
        { id: 1, rating: 5, text: "Очень вкусный мёд", authorName: "Данияр", created_at: "2026-12-01T10:00:00Z", mine: false },
        { id: 2, rating: 4, text: "", authorName: "Мадина", created_at: "2026-12-02T10:00:00Z", mine: false },
      ],
    }),
  ),
  http.post("*/api/products/:id/reviews", () =>
    HttpResponse.json(
      { id: 3, rating: 5, text: "ок", authorName: "Айгерим", created_at: "2026-12-03T10:00:00Z", mine: true },
      { status: 201 },
    ),
  ),
  http.delete("*/api/reviews/:id", () => new HttpResponse(null, { status: 204 })),
];
