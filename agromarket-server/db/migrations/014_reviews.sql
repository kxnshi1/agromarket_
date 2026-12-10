-- 014_reviews.sql — отзывы на товары (ЛР14, итоговый проект).
-- Совместима назад: только ДОБАВЛЯЕТ таблицу и индекс, ничего не удаляет и не переименовывает.
-- Поэтому после Instant Rollback кода на Render старая версия API продолжит работать:
-- она просто не знает про таблицу reviews. Скрипт можно запускать повторно.
BEGIN;

CREATE TABLE IF NOT EXISTS reviews (
    id         serial PRIMARY KEY,
    -- удалили товар или пользователя — их отзывы удаляются вместе с ними
    product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- оценка от 1 до 5 даже в обход API
    rating     smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
    -- текст необязателен, но не длиннее 500 символов даже в обход API
    text       text NOT NULL DEFAULT '' CHECK (char_length(text) <= 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    -- один отзыв на товар от одного пользователя: защита от двойного клика и гонки
    CONSTRAINT reviews_product_user_key UNIQUE (product_id, user_id)
);

-- список отзывов товара: WHERE product_id = $1 ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS reviews_product_id_idx ON reviews (product_id, created_at DESC);

COMMIT;
