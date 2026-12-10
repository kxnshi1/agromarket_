// src/components/ReviewsSection.jsx — отзывы на товар (ЛР14).
// Состояния: загрузка, ошибка загрузки, пусто, список, форма (только если сервер сказал canReview).
// Скрытие формы — удобство. Настоящая защита — 403 на сервере (tests/reviews.test.js).
import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api";

const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

export default function ReviewsSection({ productId, productName, user }) {
  const [data, setData] = useState(null); // null — ещё грузим
  const [loadError, setLoadError] = useState("");
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState(null); // { message, details }
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await apiFetch(`/products/${productId}/reviews`));
      setLoadError("");
    } catch (err) {
      setLoadError(err.message || "Не удалось загрузить отзывы");
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load, user?.id]); // после входа/выхода список перезапрашивается: canReview и mine зависят от токена

  async function submit(e) {
    e.preventDefault();
    setSending(true);
    setFormError(null);
    try {
      await apiFetch(`/products/${productId}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating: Number(rating), text }),
      });
      setText("");
      setRating("5");
      await load(); // среднее и список считает сервер — берём готовое, а не пересчитываем сами
    } catch (err) {
      setFormError({ message: err.message, details: err.details ?? [] });
    } finally {
      setSending(false);
    }
  }

  async function remove(id) {
    setActionError("");
    try {
      await apiFetch(`/reviews/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <section className="reviews" aria-label={`Отзывы: ${productName}`}>
      {loadError && <p role="alert">{loadError}</p>}
      {!loadError && data === null && <p role="status">Загрузка отзывов…</p>}

      {data && (
        <>
          {data.count > 0 ? (
            <p data-testid="reviews-summary">
              Средняя оценка: {String(data.average).replace(".", ",")} из 5 · отзывов: {data.count}
            </p>
          ) : (
            <p>Отзывов пока нет.</p>
          )}
          {actionError && <p role="alert">{actionError}</p>}
          {data.items.length > 0 && (
            <ul>
              {data.items.map((r) => (
                <li key={r.id} data-testid="review">
                  <strong>{r.authorName}</strong> <span aria-label={`Оценка ${r.rating} из 5`}>{stars(r.rating)}</span>
                  {r.text && <p>{r.text}</p>}
                  {(r.mine || user?.role === "admin") && (
                    <button type="button" onClick={() => remove(r.id)}>
                      {r.mine ? "Удалить мой отзыв" : `Удалить отзыв: ${r.authorName}`}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {data.canReview && (
            <form onSubmit={submit}>
              <label htmlFor={`review-rating-${productId}`}>Оценка</label>
              <select
                id={`review-rating-${productId}`}
                value={rating}
                onChange={(e) => setRating(e.target.value)}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <label htmlFor={`review-text-${productId}`}>Ваш отзыв</label>
              <textarea
                id={`review-text-${productId}`}
                value={text}
                maxLength={500}
                onChange={(e) => setText(e.target.value)}
              />
              <button type="submit" disabled={sending}>
                {sending ? "Отправка…" : "Отправить отзыв"}
              </button>
              {formError && (
                <div role="alert">
                  {formError.message}
                  {formError.details.length > 0 && (
                    <ul>
                      {formError.details.map((d) => (
                        <li key={d.field}>{d.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </form>
          )}
          {!data.canReview && !user && <p>Войдите, чтобы оставить отзыв.</p>}
          {!data.canReview && user && user.role !== "admin" && !data.items.some((r) => r.mine) && (
            <p>Оставить отзыв могут покупатели этого товара.</p>
          )}
        </>
      )}
    </section>
  );
}
