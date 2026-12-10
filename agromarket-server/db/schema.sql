DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS shop_order_items;
DROP TABLE IF EXISTS shop_orders;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;
CREATE TABLE users (id SERIAL PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE products (id SERIAL PRIMARY KEY,name TEXT NOT NULL,category TEXT,price INTEGER NOT NULL CHECK(price>=0),unit TEXT NOT NULL DEFAULT 'кг',image TEXT,stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE orders (id SERIAL PRIMARY KEY,user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,name TEXT NOT NULL,email TEXT NOT NULL,phone TEXT,quantity INTEGER NOT NULL CHECK(quantity>=10),delivery_date DATE,comment TEXT,status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','processing','done','cancelled')),created_at TIMESTAMPTZ NOT NULL DEFAULT now());
-- Заказы корзины (ЛР13). Те же таблицы создаёт db/migrations/013_orders.sql
CREATE TABLE shop_orders (id SERIAL PRIMARY KEY,buyer_id INTEGER NOT NULL REFERENCES users(id),status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','confirmed','shipped','cancelled')),total INTEGER NOT NULL CHECK(total>=0),address TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE shop_order_items (order_id INTEGER NOT NULL REFERENCES shop_orders(id) ON DELETE CASCADE,product_id INTEGER NOT NULL REFERENCES products(id),quantity INTEGER NOT NULL CHECK(quantity>0),price INTEGER NOT NULL CHECK(price>=0),PRIMARY KEY(order_id,product_id));
CREATE INDEX shop_orders_buyer_id_idx ON shop_orders(buyer_id);
CREATE INDEX shop_order_items_product_id_idx ON shop_order_items(product_id);
-- Отзывы (ЛР14). Те же таблицы создаёт db/migrations/014_reviews.sql
CREATE TABLE reviews (id SERIAL PRIMARY KEY,product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,rating SMALLINT NOT NULL CHECK(rating BETWEEN 1 AND 5),text TEXT NOT NULL DEFAULT '' CHECK(char_length(text)<=500),created_at TIMESTAMPTZ NOT NULL DEFAULT now(),CONSTRAINT reviews_product_user_key UNIQUE(product_id,user_id));
CREATE INDEX reviews_product_id_idx ON reviews(product_id,created_at DESC);
