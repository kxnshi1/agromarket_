import React, { useState } from "react";
import AddToCartButton from "./AddToCartButton";
import StockEditor from "./StockEditor";
import ReviewsSection from "./ReviewsSection";

function ProductCard({ product, featured, isAdmin = false, user = null, onStockSaved }) {
  const [showReviews, setShowReviews] = useState(false); // отзывы грузим только по клику
  return (
    <article
      className={featured ? "card card--featured" : "card"}
      data-testid="product-card"
    >
      {featured && <span className="badge">Товар недели</span>}
      <img src={product.image} alt={product.name} />
      <h3>{product.name}</h3>
      <p className="price">
        {product.price.toLocaleString("ru-RU")} тг / {product.unit}
      </p>
      <AddToCartButton product={product} />
      <button
        type="button"
        aria-expanded={showReviews}
        onClick={() => setShowReviews((v) => !v)}
      >
        {showReviews ? "Скрыть отзывы" : "Отзывы"}
        <span className="sr-only">: {product.name}</span>
      </button>
      {showReviews && (
        <ReviewsSection productId={product.id} productName={product.name} user={user} />
      )}
      {isAdmin && <StockEditor product={product} onSaved={onStockSaved} />}
    </article>
  );
}
export default ProductCard;
