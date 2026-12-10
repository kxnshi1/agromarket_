import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductCard from "./ProductCard";
import { renderWithProviders } from "../test/utils";

const honey = {
  id: 1,
  name: "Мёд алтайский",
  price: 4500,
  unit: "кг",
  image: "/images/honey.svg",
};

describe("ProductCard", () => {
  test("показывает название и цену с единицей измерения", () => {
    renderWithProviders(<ProductCard product={honey} />);

    expect(
      screen.getByRole("heading", { name: "Мёд алтайский" }),
    ).toBeInTheDocument();
    // toLocaleString('ru-RU') даёт «4 500» с неразрывным пробелом, поэтому \s
    expect(screen.getByText(/4\s500 тг \/ кг/)).toBeInTheDocument();
  });

  test("картинка имеет alt с названием товара", () => {
    renderWithProviders(<ProductCard product={honey} />);
    expect(screen.getByAltText("Мёд алтайский")).toHaveAttribute(
      "src",
      "/images/honey.svg",
    );
  });

  test("у обычной карточки нет бейджа «Товар недели»", () => {
    renderWithProviders(<ProductCard product={honey} />);
    expect(screen.queryByText("Товар недели")).not.toBeInTheDocument();
  });

  test("у выделенной карточки есть бейдж «Товар недели»", () => {
    renderWithProviders(<ProductCard product={honey} featured />);
    expect(screen.getByText("Товар недели")).toBeInTheDocument();
  });

  test("кнопка «В корзину» кладёт товар в корзину (ЛР13: корзина — контекст)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ProductCard product={honey} />);

    await user.click(screen.getByRole("button", { name: /в корзину/i }));
    expect(screen.getByText(/в корзине: 1/i)).toBeInTheDocument();
  });
});

describe("ProductCard — отзывы (ЛР14)", () => {
  test("отзывы не грузятся, пока их не открыли; кнопка «Отзывы» раскрывает и скрывает блок", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ProductCard product={honey} />);
    expect(screen.queryByRole("region", { name: /отзывы/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^отзывы/i }));
    expect(await screen.findByRole("region", { name: "Отзывы: Мёд алтайский" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /скрыть отзывы/i })).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: /скрыть отзывы/i }));
    expect(screen.queryByRole("region", { name: /отзывы/i })).not.toBeInTheDocument();
  });
});
