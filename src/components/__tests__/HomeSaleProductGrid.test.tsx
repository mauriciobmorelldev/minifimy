import { fireEvent, render, screen, within } from "@testing-library/react";
import { HomeSaleProductGrid } from "@/components/HomeSaleProductGrid";
import { products } from "@/lib/products";

jest.mock("@/components/ProductCard", () => ({
  ProductCard: ({ product }: { product: { name: string } }) => <article>{product.name}</article>,
}));

it("limits each home shelf to eight products and loads more independently", () => {
  const stock = Array.from({ length: 18 }, (_, index) => ({
    ...products[0],
    id: String(index),
    name: `Prenda ${index + 1}`,
  }));

  render(
    <>
      <section aria-label="Precios especiales">
        <HomeSaleProductGrid id="special-products" products={stock} />
      </section>
      <section aria-label="Combos">
        <HomeSaleProductGrid id="combo-products" products={stock.slice(0, 9)} />
      </section>
      <section aria-label="Pocos productos">
        <HomeSaleProductGrid id="short-shelf" products={stock.slice(0, 4)} />
      </section>
    </>,
  );

  const specials = within(screen.getByRole("region", { name: "Precios especiales" }));
  const combos = within(screen.getByRole("region", { name: "Combos" }));
  const smallShelf = within(screen.getByRole("region", { name: "Pocos productos" }));

  expect(specials.getAllByRole("article")).toHaveLength(8);
  expect(combos.getAllByRole("article")).toHaveLength(8);
  expect(smallShelf.queryByRole("button", { name: "Ver más productos" })).not.toBeInTheDocument();

  fireEvent.click(specials.getByRole("button", { name: "Ver más productos" }));
  expect(specials.getAllByRole("article")).toHaveLength(16);
  expect(combos.getAllByRole("article")).toHaveLength(8);

  fireEvent.click(specials.getByRole("button", { name: "Ver más productos" }));
  expect(specials.getAllByRole("article")).toHaveLength(18);
  expect(specials.queryByRole("button", { name: "Ver más productos" })).not.toBeInTheDocument();
});
