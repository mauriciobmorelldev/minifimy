"use client";

import { useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@/models/product";
import styles from "./BlackFridayHero.module.css";

const productsPerPage = 8;

export function HomeSaleProductGrid({ id, products }: { id: string; products: Product[] }) {
  const [visibleCount, setVisibleCount] = useState(productsPerPage);
  const visibleProducts = products.slice(0, visibleCount);

  return (
    <>
      <div id={id} className={`${styles.productGrid} ${styles.flashProducts}`}>
        {visibleProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            compactMobile
            sizes="(min-width: 768px) 320px, 224px"
          />
        ))}
      </div>
      {visibleCount < products.length && (
        <button
          type="button"
          className={styles.loadMore}
          aria-controls={id}
          onClick={() => setVisibleCount((count) => count + productsPerPage)}
        >
          Ver más productos
        </button>
      )}
      <span className="sr-only" role="status">
        {visibleCount > productsPerPage && `Mostrando ${visibleProducts.length} de ${products.length} productos`}
      </span>
    </>
  );
}
