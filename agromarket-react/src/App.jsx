import React, { useEffect, useState } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import ProductCard from "./components/ProductCard";
import ContactForm from "./components/ContactForm";

import { API_URL, apiFetch } from "./api";
import LoginForm from "./components/LoginForm";
import AddProductForm from "./components/AddProductForm";
import CartPage from "./pages/CartPage";
import OrdersPage from "./pages/OrdersPage";
import IncomingOrdersPage from "./pages/IncomingOrdersPage";

function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [revision, setRevision] = useState(0);
  // В проекте нет React Router: экран выбирается состоянием.
  // catalog | cart | orders | incoming
  const [view, setView] = useState("catalog");
  const [createdId, setCreatedId] = useState(null);
  function navigate(next) {
    if (next !== "orders") setCreatedId(null);
    if (next === "catalog") setRevision((v) => v + 1); // свежие остатки после покупок
    setView(next);
  }
  useEffect(() => {
    let active = true;
    const expired = () => {
      setUser(null);
      setView("catalog");
    };
    window.addEventListener("auth-expired", expired);
    if (localStorage.getItem("token"))
      apiFetch("/auth/me")
        .then((u) => {
          if (active) setUser(u);
        })
        .catch(() => {
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setChecking(false);
        });
    else setChecking(false);
    return () => {
      active = false;
      window.removeEventListener("auth-expired", expired);
    };
  }, []);
  function login(user, token) {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setUser(user);
  }
  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setView("catalog");
  }
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const query = search.trim()
      ? `?search=${encodeURIComponent(search.trim())}`
      : "";

    // Бесплатный сервер «засыпает» и просыпается до минуты. Если ответа нет
    // за 3 секунды — объясняем пользователю, что это не поломка
    setLoading(true);
    setLoadError(false);
    const slowTimer = setTimeout(() => setSlow(true), 3000);

    fetch(`${API_URL}/products${query}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Ошибка загрузки товаров");
        return res.json();
      })
      .then(setProducts)
      .catch((error) => {
        if (error.name !== "AbortError") {
          setProducts([]);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        clearTimeout(slowTimer);
        setSlow(false);
        setLoading(false);
      });

    return () => {
      clearTimeout(slowTimer);
      controller.abort();
    };
  }, [search, revision]);

  return (
    <>
      <Header user={user} onNavigate={navigate} />
      <main className="page">
        <div style={{ gridColumn: "1 / -1" }}>
          {checking ? (
            <p>Проверка входа…</p>
          ) : user ? (
            <section className="auth-panel">
              <p>
                Вы вошли как {user.name} ({user.role})
              </p>
              <button onClick={logout}>Выйти</button>
            </section>
          ) : (
            <LoginForm onLogin={login} />
          )}
        </div>
        {view === "cart" && (
          <div style={{ gridColumn: "1 / -1" }}>
            <CartPage
              user={user}
              onNavigate={navigate}
              onCreated={(id) => {
                setCreatedId(id);
                setRevision((v) => v + 1);
                setView("orders");
              }}
            />
          </div>
        )}
        {view === "orders" && user && (
          <div style={{ gridColumn: "1 / -1" }}>
            <OrdersPage createdId={createdId} />
          </div>
        )}
        {view === "incoming" && user?.role === "admin" && (
          <div style={{ gridColumn: "1 / -1" }}>
            <IncomingOrdersPage />
          </div>
        )}
        {view === "orders" && !user && (
          <p style={{ gridColumn: "1 / -1" }}>Войдите, чтобы увидеть заказы.</p>
        )}
        {view === "catalog" && (<>
        <section id="catalog" className="catalog">
          <div className="catalog-toolbar">
            <div>
              <p className="eyebrow">Свежие продукты с фермы</p>
              <h1>Каталог</h1>
            </div>
            <label className="search-box">
              <span className="sr-only">Поиск товаров</span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Найти продукт..."
              />
            </label>
          </div>

          {user?.role === "admin" && (
            <AddProductForm
              onAdded={() => {
                setSearch("");
                setRevision((v) => v + 1);
              }}
            />
          )}
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                featured={product.id === 1}
                isAdmin={user?.role === "admin"}
                user={user}
                onStockSaved={() => setRevision((v) => v + 1)}
              />
            ))}
          </div>

          {loading && !slow && (
            <p className="empty-state" role="status">
              Загрузка товаров…
            </p>
          )}
          {loading && slow && (
            <p className="empty-state" role="status">
              Сервер просыпается, это может занять до минуты…
            </p>
          )}
          {!loading && loadError && (
            <p className="empty-state" role="alert">
              Не удалось загрузить товары. Попробуйте обновить страницу.
            </p>
          )}
          {!loading && !loadError && products.length === 0 && (
            <p className="empty-state">
              Ничего не найдено. Попробуйте другой запрос.
            </p>
          )}
        </section>

        <aside id="delivery" className="sidebar">
          <h2>Доставка</h2>
          <p>Привезём фермерские продукты прямо к двери.</p>
          <ul>
            <li>Астана — на следующий день</li>
            <li>Акмолинская область — 2–3 дня</li>
            <li>Бесплатно от 20 000 тг</li>
          </ul>
        </aside>

        <ContactForm />
        </>)}
      </main>
      <Footer />
    </>
  );
}

export default App;
