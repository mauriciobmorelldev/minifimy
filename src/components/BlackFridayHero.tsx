import Image from "next/image";
import Link from "next/link";
import { BlackFridayBenefitRail } from "@/components/BlackFridayBenefitRail";
import { CampaignArrow } from "@/components/CampaignArrow";
import { isChristmasThemeActive } from "@/lib/christmas-theme";
import { BLACK_FRIDAY_CATEGORY_IMAGES, BLACK_FRIDAY_DISCOUNT, BLACK_FRIDAY_INSTALLMENTS, formatBlackFridayPrice, LOCAL_SHIPPING_GOAL, NATIONAL_SHIPPING_GOAL } from "@/lib/black-friday";
import styles from "./BlackFridayHero.module.css";

export function BlackFridayHero({ campaign }: { campaign: boolean }) {
  const christmas = !campaign && isChristmasThemeActive();

  return (
    <section className={styles.shell} aria-labelledby="home-promo-title">
      <div className={styles.campaign}>
        <div className={`${styles.hero} ${styles.campaignSurface}`}>
          <div className={styles.heroPhoto}>
            <Image src="/brand/hero/home-banner-3.jpeg" alt="" fill unoptimized preload />
            {christmas && <span className={styles.christmasLights} aria-hidden="true" />}
          </div>
          <div className={styles.heroCopy}>
            <h1 id="home-promo-title" className={styles.campaignTitle}>
              {campaign ? (
                <>Black <span className={styles.campaignRibbon}>Friday</span></>
              ) : christmas ? (
                <>Navidad <span className={styles.campaignRibbon}>en MiniFimy</span></>
              ) : (
                <>Mini ropa, <span className={styles.campaignRibbon}>maxi amor</span></>
              )}
            </h1>
            <p>{campaign ? "Hasta el miércoles 2 de diciembre" : christmas ? "Mini ropa, maxi amor" : "Prendas para cada etapa"}</p>
            <Link href="/catalogo">Ver catálogo <CampaignArrow /></Link>
          </div>
        </div>
        <BlackFridayBenefitRail>
          <article className={`${styles.benefit} ${styles.paymentBanner}`} aria-label="Medios de pago">
            <div className={styles.benefitLead}>
              <span>Hasta</span>
              <strong>{campaign ? BLACK_FRIDAY_DISCOUNT : 30}%</strong>
              <span>de descuento</span>
            </div>
            <div className={styles.benefitDetails}>
              <p>Pagando por <b>transferencia</b></p>
              <p>Hasta <b>{campaign ? BLACK_FRIDAY_INSTALLMENTS : 3} cuotas</b> sin interés</p>
            </div>
          </article>
          <article className={`${styles.benefit} ${styles.shippingBanner}`} aria-label="Envíos">
            <p className={styles.benefitLead}><span>{campaign ? "Envío" : "Envíos a"}</span> <strong>{campaign ? "gratis" : "todo el país"}</strong></p>
            <div className={styles.benefitDetails}>
              {campaign ? (
                <>
                  <p>Corrientes Capital <b>desde {formatBlackFridayPrice(LOCAL_SHIPPING_GOAL)}</b></p>
                  <p>Todo el país <b>desde {formatBlackFridayPrice(NATIONAL_SHIPPING_GOAL)}</b></p>
                </>
              ) : (
                <>
                  <p>Correo Argentino <b>a domicilio o sucursal</b></p>
                  <p>Entrega en <b>Corrientes Capital</b></p>
                </>
              )}
            </div>
          </article>
        </BlackFridayBenefitRail>
      </div>

      <nav className={styles.collections} aria-label="Categorías destacadas">
        <Link href="/catalogo?etapa=bebes&publico=bebes" prefetch={false}>
          <Image src={BLACK_FRIDAY_CATEGORY_IMAGES.bebes} alt="" fill unoptimized />
          <span>Bebés <CampaignArrow /></span>
        </Link>
        <Link href="/catalogo?etapa=ninos&publico=ninos" prefetch={false}>
          <Image src={BLACK_FRIDAY_CATEGORY_IMAGES.ninos} alt="" fill unoptimized />
          <span>Niños <CampaignArrow /></span>
        </Link>
        <Link href="/catalogo?etapa=ninos&publico=ninas" prefetch={false}>
          <Image src={BLACK_FRIDAY_CATEGORY_IMAGES.ninas} alt="" fill unoptimized />
          <span>Niñas <CampaignArrow /></span>
        </Link>
      </nav>
    </section>
  );
}
