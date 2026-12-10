// src/components/ReviewsSection.test.jsx — отзывы: успех, ошибки сервера, пусто, загрузка, права (ЛР14)
import React from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import { server } from "../test/server";
import ReviewsSection from "./ReviewsSection";
import { renderWithProviders } from "../test/utils";

const buyer = { id: 8, name: "Айгерим", role: "user" };
const admin = { id: 7, name: "Админ", role: "admin" };

const review = (over = {}) => ({
  id: 1,
  rating: 5,
  text: "Очень вкусный мёд",
  authorName: "Данияр",
  created_at: "2026-12-01T10:00:00Z",
  mine: false,
  ...over,
});
const reply = (body) => http.get("*/api/products/:id/reviews", () => HttpResponse.json(body));

function renderReviews(user = buyer) {
  if (user) localStorage.setItem("token", "test-token");
  return renderWithProviders(<ReviewsSection productId={1} productName="Мёд алтайский" user={user} />);
}

describe("ReviewsSection", () => {
  test("показывает среднюю оценку, количество и отзывы с именем автора", async () => {
    renderReviews(); // стандартный обработчик из handlers.js: 2 отзыва, среднее 4,5
    expect(await screen.findByTestId("reviews-summary")).toHaveTextContent("4,5 из 5 · отзывов: 2");
    const items = screen.getAllByTestId("review");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Данияр")).toBeInTheDocument();
    expect(within(items[0]).getByText("Очень вкусный мёд")).toBeInTheDocument();
  });

  test("покупатель отправляет отзыв: на сервер уходят число и текст, затем список обновляется", async () => {
    const user = userEvent.setup();
    let sent;
    let created = false;
    server.use(
      http.get("*/api/products/:id/reviews", () =>
        HttpResponse.json({
          average: created ? 5 : null,
          count: created ? 1 : 0,
          canReview: !created,
          items: created ? [review({ id: 3, authorName: "Айгерим", text: "Спасибо!", mine: true })] : [],
        }),
      ),
      http.post("*/api/products/:id/reviews", async ({ request }) => {
        sent = await request.json();
        created = true;
        return HttpResponse.json(review({ id: 3, mine: true }), { status: 201 });
      }),
    );
    renderReviews();

    await user.selectOptions(await screen.findByLabelText("Оценка"), "4");
    await user.type(screen.getByLabelText("Ваш отзыв"), "Спасибо!");
    await user.click(screen.getByRole("button", { name: "Отправить отзыв" }));

    await waitFor(() => expect(sent).toEqual({ rating: 4, text: "Спасибо!" })); // rating — число, не строка
    expect(await screen.findByText("Спасибо!")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Отправить отзыв" })).not.toBeInTheDocument(); // форма исчезла
  });

  test("сервер ответил 409 или 400 — сообщение показано в role=alert, форма остаётся", async () => {
    const user = userEvent.setup();
    server.use(
      reply({ average: null, count: 0, canReview: true, items: [] }),
      http.post("*/api/products/:id/reviews", () =>
        HttpResponse.json({ error: "Вы уже оставили отзыв на этот товар" }, { status: 409 }),
      ),
    );
    renderReviews();
    await user.click(await screen.findByRole("button", { name: "Отправить отзыв" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Вы уже оставили отзыв на этот товар");
    expect(screen.getByRole("button", { name: "Отправить отзыв" })).toBeEnabled(); // можно исправить и повторить

    server.use(
      http.post("*/api/products/:id/reviews", () =>
        HttpResponse.json(
          { error: "Некорректные данные отзыва", details: [{ field: "text", message: "Не больше 500 символов" }] },
          { status: 400 },
        ),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Отправить отзыв" }));
    expect(await screen.findByText("Не больше 500 символов")).toBeInTheDocument();
  });

  test("у товара без отзывов — «Отзывов пока нет», без средней оценки", async () => {
    server.use(reply({ average: null, count: 0, canReview: false, items: [] }));
    renderReviews();
    expect(await screen.findByText("Отзывов пока нет.")).toBeInTheDocument();
    expect(screen.queryByTestId("reviews-summary")).not.toBeInTheDocument();
  });

  test("пока отзывы грузятся — «Загрузка отзывов…»", async () => {
    server.use(
      http.get("*/api/products/:id/reviews", async () => {
        await delay(150);
        return HttpResponse.json({ average: null, count: 0, canReview: false, items: [] });
      }),
    );
    renderReviews();
    expect(screen.getByRole("status")).toHaveTextContent("Загрузка отзывов…");
    expect(await screen.findByText("Отзывов пока нет.")).toBeInTheDocument();
    expect(screen.queryByText("Загрузка отзывов…")).not.toBeInTheDocument();
  });

  test("ошибка загрузки — понятное сообщение в role=alert", async () => {
    server.use(
      http.get("*/api/products/:id/reviews", () => HttpResponse.json({ error: "Товар не найден" }, { status: 404 })),
    );
    renderReviews();
    expect(await screen.findByRole("alert")).toHaveTextContent("Товар не найден");
  });

  test("нет прав: гостю — «Войдите», вошедшему без покупки — подсказка, и формы нет у обоих", async () => {
    server.use(reply({ average: 5, count: 1, canReview: false, items: [review()] }));
    const { unmount } = renderReviews(null);
    expect(await screen.findByText("Войдите, чтобы оставить отзыв.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Ваш отзыв")).not.toBeInTheDocument();
    unmount();

    renderReviews(buyer);
    expect(await screen.findByText("Оставить отзыв могут покупатели этого товара.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Ваш отзыв")).not.toBeInTheDocument();
  });

  test("автор видит кнопку «Удалить мой отзыв» только у своего отзыва; после удаления список обновляется", async () => {
    const user = userEvent.setup();
    let deleted = false;
    server.use(
      http.get("*/api/products/:id/reviews", () =>
        HttpResponse.json({
          average: 5,
          count: deleted ? 1 : 2,
          canReview: false,
          items: [
            review({ id: 1, authorName: "Данияр" }),
            ...(deleted ? [] : [review({ id: 2, authorName: "Айгерим", text: "Мой отзыв", mine: true })]),
          ],
        }),
      ),
      http.delete("*/api/reviews/:id", () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderReviews();
    expect(await screen.findAllByTestId("review")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /удалить/i })).toHaveLength(1); // у чужого отзыва кнопки нет

    await user.click(screen.getByRole("button", { name: "Удалить мой отзыв" }));
    await waitFor(() => expect(screen.getAllByTestId("review")).toHaveLength(1));
    expect(screen.queryByText("Мой отзыв")).not.toBeInTheDocument();
  });

  test("администратор видит кнопку удаления у каждого отзыва", async () => {
    renderReviews(admin); // стандартный обработчик: два чужих отзыва
    expect(await screen.findByRole("button", { name: "Удалить отзыв: Данияр" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Удалить отзыв: Мадина" })).toBeInTheDocument();
  });
});
