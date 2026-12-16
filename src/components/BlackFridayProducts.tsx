import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { HomeSaleProductGrid } from "@/components/HomeSaleProductGrid";
import { CampaignArrow } from "@/components/CampaignArrow";
import { FlashSaleCountdown } from "@/components/FlashSaleCountdown";
import { formatBlackFridayPrice } from "@/lib/black-friday";
import { campaignEndsAt } from "@/lib/black-friday-server";
import { getHomeOfferPrice, type CategoryOffer } from "@/lib/black-friday-products";
import { christmasCapsuleLink } from "@/lib/christmas-theme";
import type { Product } from "@/models/product";
import styles from "./BlackFridayHero.module.css";

function SaleShelf({ id, title, emphasis, products, emptyMessage, countdown, campaign, categoryHref }: {
  id: string;
  title: string;
  emphasis?: string;
  products: Product[];
  emptyMessage?: string;
  countdown?: ReactNode;
  campaign: boolean;
  categoryHref?: string;
}) {
  const first = products[0];
  const price = first && getHomeOfferPrice(first, campaign);
  if (!price && !emptyMessage && !categoryHref) return null;

  return (
    <section className={styles.flashSale} aria-labelledby={id}>
      <div className={styles.flashHeading}>
        {countdown}
        <h2 id={id}>{title}{emphasis && <> <em>{emphasis}</em></>}</h2>
        {categoryHref ? (
          <Link className={styles.capsuleLink} href={categoryHref} prefetch={false}>
            Ver cápsula <CampaignArrow />
          </Link>
        ) : <div className={styles.flashPrice}>
          {price ? (
            <>
              <span>Desde</span>
              <strong>{formatBlackFridayPrice(price)}</strong>
              {(campaign || first?.prices?.discount) && <span>Por transferencia</span>}
            </>
          ) : <strong><span className="sr-only">Precio no disponible</span><span aria-hidden="true">—</span></strong>}
        </div>}
      </div>
      {products.length > 0 ? (
        <HomeSaleProductGrid id={`${id}-products`} products={products} />
      ) : (
        <p className={styles.saleEmpty}>{emptyMessage}</p>
      )}
    </section>
  );
}

export function BlackFridayProducts({ flashSale, combosSale, categoryOffers, campaign, christmasProducts }: {
  flashSale: Product[];
  combosSale: Product[];
  categoryOffers: CategoryOffer[];
  campaign: boolean;
  christmasProducts: Product[];
}) {
  return (
    <div className={styles.catalogue}>
      {christmasProducts.length > 0 && (
        <SaleShelf
          id="christmas-capsule"
          title={christmasCapsuleLink.label}
          categoryHref={christmasCapsuleLink.href}
          products={christmasProducts}
          campaign={false}
        />
      )}
      <SaleShelf
        id="campaign-flash-sale"
        title={campaign ? "Flash" : "Precios especiales"}
        emphasis={campaign ? "Sale" : undefined}
        products={flashSale}
        campaign={campaign}
        countdown={campaign ? <FlashSaleCountdown endsAt={campaignEndsAt} /> : undefined}
      />
      {categoryOffers.length > 0 && (
        <nav className={`${styles.collections} ${styles.categoryOffers}`} aria-label="Precios por categoría">
          {categoryOffers.map(({ label, href, price, image }) => (
            <Link key={label} href={href} prefetch={false}>
              {image && <Image src={image} alt="" fill sizes="(min-width: 768px) 420px, 33vw" />}
              <span>
                <span>
                  {label}
                  <small>{price === undefined ? "Ver categoría" : <>Desde <strong>{formatBlackFridayPrice(price)}</strong></>}</small>
                </span>
                <CampaignArrow />
              </span>
            </Link>
          ))}
        </nav>
      )}
      <SaleShelf
        id="campaign-combos-sale"
        title="Combos"
        emphasis={campaign ? "Black" : undefined}
        products={combosSale}
        campaign={campaign}
        emptyMessage="Todavía no hay combos disponibles."
      />
      <nav className={styles.moreCategories} aria-label="Más categorías">
        <h2>Explorá más categorías</h2>
        <div>
          <Link href="/catalogo?q=body">Bodys <CampaignArrow /></Link>
          <Link href="/catalogo?q=pijama">Pijamas <CampaignArrow /></Link>
          <Link href="/catalogo/accesorios">Accesorios <CampaignArrow /></Link>
        </div>
      </nav>
    </div>
  );
}
