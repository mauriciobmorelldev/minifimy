"use client";

import { resolveCatalogAge } from "@/lib/catalog-age";
import { groupSizesByLabel } from "@/lib/catalog-taxonomy";
import { parseProductAudience } from "@/lib/catalog-audience";
import { BLACK_FRIDAY_INSTALLMENTS, formatBlackFridayPrice } from "@/lib/black-friday";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { catalogUrl, facetValues, toggleFacet, type CatalogSelection } from "@/lib/catalog-facets";
import { ProductCard } from "@/components/ProductCard";
import { ProductSearchSuggestions } from "@/components/ProductSearchSuggestions";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useProductSuggestions } from "@/hooks/use-product-suggestions";
import type { Category, Product, ProductFilterOptions } from "@/models/product";
import styles from "./CampaignCatalog.module.css";
import campaignStyles from "./BlackFridayHero.module.css";

interface CatalogExperienceProps {
  products: Product[];
  categories: Category[];
  filterOptions: ProductFilterOptions;
  totalProducts: number;
  totalPages: number;
  currentPage: number;
  perPage: number;
  campaignBanner?: { active: boolean; title: string; offer?: { cardPrice: number; image?: string } };
}

function formatPrice(value: number) {
  return `AR$ ${Math.round(value).toLocaleString("es-AR")}`;
}

function clampPrice(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function parsePriceRange(value: string, min: number, max: number) {
  if (!max || min >= max || value === "all") return { min, max, isDefault: true };

  const [rawMin, rawMax] = value.split("-").map(Number);
  const nextMin = clampPrice(Number.isFinite(rawMin) ? rawMin : min, min, max);
  const nextMax = clampPrice(Number.isFinite(rawMax) ? rawMax : max, min, max);
  const sortedMin = Math.min(nextMin, nextMax);
  const sortedMax = Math.max(nextMin, nextMax);

  return { min: sortedMin, max: sortedMax, isDefault: sortedMin === min && sortedMax === max };
}

function serializePriceRange(min: number, max: number, limitMin: number, limitMax: number) {
  return min <= limitMin && max >= limitMax ? "all" : `${Math.round(min)}-${Math.round(max)}`;
}

export function CatalogExperience({ products, categories, filterOptions, totalProducts, totalPages, currentPage, campaignBanner }: CatalogExperienceProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const routeCategory = pathname.startsWith("/catalogo/") ? pathname.split("/").filter(Boolean)[1] ?? "all" : "all";
  const scopedCategories = routeCategory === "all" ? [] : [routeCategory];
  const appliedQuery = searchParams.get("q") ?? "";
  const [searchDraft, setSearchDraft] = useState({ applied: appliedQuery, text: appliedQuery });
  if (searchDraft.applied !== appliedQuery) {
    setSearchDraft({ applied: appliedQuery, text: appliedQuery });
  }
  const query = searchDraft.text;
  const size = facetValues(searchParams.getAll("talle"));
  const color = facetValues(searchParams.getAll("color"));
  const priceRange = searchParams.get("precio") ?? "all";
  const sort = searchParams.get("orden") ?? "featured";
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const searchFormRef = useRef<HTMLFormElement>(null);
  const suggestions = useProductSuggestions(query, searchActive, true);

  useEffect(() => {
    if (!searchActive) return;
    const closeOutside = (event: PointerEvent) => {
      if (!searchFormRef.current?.contains(event.target as Node)) setSearchActive(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [searchActive]);

  const selection: CatalogSelection = { etapa: resolveCatalogAge(categories, scopedCategories, searchParams.get("etapa")), publico: parseProductAudience(searchParams.get("publico")), q: appliedQuery, categoria: scopedCategories, talle: size, color, precio: priceRange, orden: sort };

  const navigate = (next: CatalogSelection, page = 1, scrollToProducts = false) => {
    const url = catalogUrl(next, page);
    startTransition(() => router.push(scrollToProducts ? `${url}#catalog-products` : url, { scroll: scrollToProducts }));
  };

  const setFilter = (next: Partial<CatalogSelection>) => {
    if (next.q !== undefined) setSearchDraft({ applied: appliedQuery, text: next.q });
    setSearchActive(false);
    navigate({ ...selection, ...next });
  };

  const priceMinLimit = Math.floor((filterOptions.price.min || 0) / 100) * 100;
  const priceMaxLimit = Math.ceil((filterOptions.price.max || 0) / 100) * 100;
  const hasPriceSlider = priceMaxLimit > priceMinLimit;
  const priceStep = 1;
  const selectedPriceRange = parsePriceRange(priceRange, priceMinLimit, priceMaxLimit);
  const priceDraftSource = `${priceRange}:${priceMinLimit}:${priceMaxLimit}`;
  const [priceDraft, setPriceDraft] = useState({ source: priceDraftSource, range: selectedPriceRange });
  if (priceDraft.source !== priceDraftSource) {
    setPriceDraft({ source: priceDraftSource, range: selectedPriceRange });
  }
  const draftPriceRange = priceDraft.range;

  const priceFillLeft = hasPriceSlider ? ((draftPriceRange.min - priceMinLimit) / (priceMaxLimit - priceMinLimit)) * 100 : 0;
  const priceFillRight = hasPriceSlider ? 100 - ((draftPriceRange.max - priceMinLimit) / (priceMaxLimit - priceMinLimit)) * 100 : 0;
  const hasDraftPriceChange = draftPriceRange.min !== selectedPriceRange.min || draftPriceRange.max !== selectedPriceRange.max;

  const updatePriceSlider = (edge: "min" | "max", value: string) => {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return;

    setPriceDraft(({ source, range: current }) => {
      const nextMin = edge === "min" ? Math.min(numericValue, current.max - priceStep) : current.min;
      const nextMax = edge === "max" ? Math.max(numericValue, current.min + priceStep) : current.max;
      return { source, range: { min: nextMin, max: nextMax, isDefault: nextMin === priceMinLimit && nextMax === priceMaxLimit } };
    });
  };

  const applyPriceFilter = () => {
    setFilter({ precio: serializePriceRange(draftPriceRange.min, draftPriceRange.max, priceMinLimit, priceMaxLimit) });
  };

  const selectedPriceName = !selectedPriceRange.isDefault ? `${formatPrice(selectedPriceRange.min)} - ${formatPrice(selectedPriceRange.max)}` : "";
  const activeFilters = [
    ...(appliedQuery ? [{ key: "q", label: appliedQuery, remove: () => setFilter({ q: "" }) }] : []),
    ...groupSizesByLabel(size).map(({ label, values }) => ({ key: `size-${label}`, label, remove: () => setFilter({ talle: size.filter((value) => !values.includes(value)) }) })),
    ...color.map((value) => ({ key: `color-${value}`, label: value, remove: () => setFilter({ color: toggleFacet(color, value) }) })),
    ...(priceRange !== "all" ? [{ key: "price", label: selectedPriceName || "Precio", remove: () => setFilter({ precio: "all" }) }] : []),
  ];
  const paginatedProducts = products;

  const goToPage = (nextPage: number) => {
    const boundedPage = Math.min(Math.max(nextPage, 1), totalPages);
    if (isPending || boundedPage === currentPage) return;
    setMobileFiltersOpen(false);
    navigate(selection, boundedPage, true);
  };

  const resetFilters = () => {
    setMobileFiltersOpen(false);
    setFilter({ q: "", talle: [], color: [], precio: "all", orden: "featured" });
  };

  const campaignPhoto = campaignBanner
    ? routeCategory === "all" && !searchParams.get("q")
      ? "/brand/black-friday/catalogo-nino.jpg"
      : campaignBanner.offer?.image
    : undefined;
  const installments = campaignBanner?.active ? BLACK_FRIDAY_INSTALLMENTS : 3;

  return (
    <main data-campaign-catalog={campaignBanner ? true : undefined} className="mobile-soft-page relative overflow-hidden bg-[#fff8ef] pb-16 pt-24 md:pb-20">
      <div className="pointer-events-none absolute inset-0 opacity-[0.055]">
        <Image src="/brand/patterns/pattern-01.png" alt="" fill sizes="100vw" className="object-cover" />
      </div>

      <section className="relative mx-auto max-w-7xl px-4 md:px-6">
        <ScrollReveal className="relative z-20">
          <div data-storefront-promos={campaignBanner && !campaignBanner.active ? true : undefined} className={campaignBanner ? `${styles.banner} ${campaignStyles.campaignSurface}` : "catalog-hero relative rounded-[1.8rem] bg-[#efe4d0] px-4 py-6 shadow-soft md:rounded-[2.4rem] md:px-10 md:py-12"}>
            {campaignPhoto && (
              <div className={styles.photo}>
                <Image src={campaignPhoto} alt="" fill sizes="(min-width: 768px) 760px, 360px" />
              </div>
            )}
            <div className={campaignBanner ? styles.content : "relative z-10 grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center"}>
              <div>
                {campaignBanner ? (
                  <div className={styles.headline}>
                    <h1 className={campaignStyles.campaignTitle}>{campaignBanner.title}</h1>
                    {campaignBanner.active && <span className={`${campaignStyles.campaignRibbon} ${styles.ribbon}`}>Black Friday</span>}
                    {campaignBanner.offer && (
                      <p className={styles.installments}>
                        Desde <strong>{formatBlackFridayPrice(campaignBanner.offer.cardPrice / installments)}</strong> por cuota
                        <span>Hasta {installments} cuotas sin interés con tarjeta</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <span className="inline-flex rounded-full bg-white/72 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.22em] text-primary shadow-soft">
                      Fimy te ayuda a encontrar
                    </span>
                    <h1 className="mt-5 max-w-3xl font-headline text-[2.15rem] font-extrabold leading-[1.02] tracking-tight text-on-surface md:mt-6 md:text-6xl">
                      Encontrá esa prenda que se siente elegida con amor.
                    </h1>
                    <p className="mt-4 max-w-2xl text-sm leading-7 text-on-surface-variant md:mt-5 md:text-lg md:leading-8">
                      Buscá por momento, talle o tipo de regalo. El catálogo se acomoda para que comprar sea más simple, más cálido y menos abrumador.
                    </p>
                  </>
                )}

                <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto] md:mt-7">
                  <form
                    ref={searchFormRef}
                    className="relative block"
                    onFocusCapture={() => setSearchActive(true)}
                    onBlurCapture={(event) => {
                      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setSearchActive(false);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setSearchActive(false);
                    }}
                    onSubmit={(event) => {
                      event.preventDefault();
                      setFilter({ q: query.trim() });
                    }}
                  >
                    <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-primary">search</span>
                    <input
                      value={query}
                      aria-label="Buscar en el catálogo"
                      onClick={() => setSearchActive(true)}
                      onChange={(event) => {
                        setSearchDraft({ applied: appliedQuery, text: event.target.value });
                        setSearchActive(true);
                      }}
                      placeholder="Buscar body, ajuar, manta, regalo..."
                      className="h-12 w-full rounded-full bg-white/88 pl-11 pr-24 text-sm font-medium text-on-surface shadow-soft outline-none ring-1 ring-white/60 transition focus:ring-2 focus:ring-primary/30 md:h-14 md:pl-12 md:pr-28"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-primary px-4 py-2 text-xs font-extrabold text-on-primary shadow-soft transition hover:bg-secondary md:right-2 md:px-5 md:py-2.5"
                      aria-label="Buscar productos"
                    >
                      Buscar
                    </button>
                    <ProductSearchSuggestions
                      suggestions={suggestions}
                      query={query}
                      onSelect={() => setSearchActive(false)}
                      className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-30 shadow-lift"
                    />
                  </form>
                  <select
                    value={sort}
                    disabled={isPending}
                    onChange={(event) => setFilter({ orden: event.target.value })}
                    className="h-12 rounded-full bg-white/88 px-4 text-sm font-bold text-primary shadow-soft outline-none ring-1 ring-white/60 md:h-14 md:px-5"
                    aria-label="Ordenar productos"
                  >
                    <option value="featured">Elegidos por Fimy</option>
                    <option value="newest">Más nuevos</option>
                    <option value="price-asc">Menor precio</option>
                    <option value="price-desc">Mayor precio</option>
                  </select>
                </div>
              </div>

              {!campaignBanner && <div className="relative hidden min-h-[330px] lg:block">
                <div className="absolute right-0 top-4 h-72 w-72 rounded-full bg-white/30 blur-sm" />
                <div className="absolute right-24 top-2 rotate-[-7deg] rounded-[2rem] bg-white p-3 shadow-lift">
                  <Image
                    src={products[0]?.images[0] ?? "/brand/illustrations/jirafa.svg"}
                    alt="Producto destacado"
                    width={230}
                    height={280}
                    className="h-72 w-56 rounded-[1.5rem] object-cover"
                    fetchPriority="high"
                  />
                  <p className="mt-3 px-2 pb-2 font-headline text-lg font-extrabold text-on-surface">
                    {products[0]?.name ?? "Pequeña joyita"}
                  </p>
                </div>
                <div className="absolute bottom-2 right-0 max-w-[230px] rounded-[1.7rem] bg-white/82 px-5 py-4 text-sm font-semibold leading-6 text-on-surface-variant shadow-soft">
                  “Si es para regalar, empezaría por acá.”
                </div>
                <Image
                  src="/brand/illustrations/jirafa.svg"
                  alt="Fimy"
                  width={120}
                  height={180}
                  className="absolute bottom-0 left-14 h-44 w-auto opacity-80"
                />
              </div>}
            </div>
          </div>
        </ScrollReveal>


        <div className="relative z-10 mt-8 grid gap-6 lg:mt-12 lg:grid-cols-[300px_1fr] lg:gap-8">
          <aside id="filtros" className="h-fit scroll-mt-28 rounded-[1.6rem] bg-white/82 p-4 shadow-soft ring-1 ring-white/70 lg:sticky lg:top-28 lg:rounded-[2rem] lg:p-5" aria-label="Filtros de catálogo">
            <div className="mb-4 flex items-center justify-between gap-4 lg:mb-6">
              <h2 className="font-headline text-xl font-extrabold text-on-surface md:text-2xl">Filtros</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((open) => !open)}
                className="rounded-full bg-[#f7efe3] px-3 py-2 text-xs font-bold text-primary lg:hidden"
                aria-expanded={mobileFiltersOpen}
                aria-controls="catalog-filter-options"
              >
                {mobileFiltersOpen ? "Ocultar filtros" : "Mostrar filtros"}
              </button>
              {activeFilters.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="hidden text-xs font-bold text-secondary lg:block"
                >
                  Limpiar
                </button>
              )}
            </div>

            <fieldset id="catalog-filter-options" disabled={isPending} className={`${mobileFiltersOpen ? "block" : "hidden"} min-w-0 space-y-5 lg:block disabled:opacity-70`}>
              <p className="rounded-[1.2rem] bg-[#f7efe3] px-4 py-3 text-xs font-semibold leading-5 text-primary/85">
                Los talles, colores y precios corresponden a las prendas de {routeCategory === "all" ? "este catálogo" : "esta categoría"}.
              </p>
              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-on-surface-variant">Talle</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFilter({ talle: [] })}
                    aria-pressed={size.length === 0}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${size.length === 0 ? "bg-secondary text-on-secondary" : "bg-[#f7efe3] text-primary"}`}
                  >
                    Todos
                  </button>
                  {groupSizesByLabel(filterOptions.sizes).map(({ label, values }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setFilter({ talle: values.some((value) => size.includes(value)) ? size.filter((value) => !values.includes(value)) : [...size, ...values] })}
                      aria-pressed={values.some((value) => size.includes(value))}
                      className={`rounded-full px-4 py-2 text-sm font-bold ${values.some((value) => size.includes(value)) ? "bg-secondary text-on-secondary" : "bg-[#f7efe3] text-primary"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filterOptions.colors.length > 0 && (
                <div>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-on-surface-variant">Color</h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setFilter({ color: [] })}
                    aria-pressed={color.length === 0}
                      className={`rounded-full px-4 py-2 text-sm font-bold ${color.length === 0 ? "bg-secondary text-on-secondary" : "bg-[#f7efe3] text-primary"}`}
                    >
                      Todos
                    </button>
                    {filterOptions.colors.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setFilter({ color: toggleFacet(color, item) })}
                      aria-pressed={color.includes(item)}
                        className={`rounded-full px-4 py-2 text-sm font-bold ${color.includes(item) ? "bg-secondary text-on-secondary" : "bg-[#f7efe3] text-primary"}`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hasPriceSlider && (
                <div className="rounded-[1.4rem] bg-[#f7efe3] p-4">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-on-surface-variant">Precio</h3>
                    <button
                      type="button"
                      onClick={() => setFilter({ precio: "all" })}
                      className="text-xs font-bold text-secondary disabled:opacity-40"
                      disabled={selectedPriceRange.isDefault}
                    >
                      Reiniciar
                    </button>
                  </div>

                  <div className="mb-5 rounded-[1.15rem] bg-white/86 px-4 py-3 shadow-soft">
                    <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.16em] text-primary/70">
                      <span>Desde</span>
                      <span>Hasta</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3 font-headline text-[1rem] font-extrabold leading-none text-on-surface">
                      <strong className="whitespace-nowrap">{formatPrice(draftPriceRange.min)}</strong>
                      <span className="h-px flex-1 bg-[#eadfcb]" />
                      <strong className="whitespace-nowrap text-secondary">{formatPrice(draftPriceRange.max)}</strong>
                    </div>
                  </div>

                  <div className="relative h-9 px-1" aria-label="Rango de precio">
                    <div className="absolute left-1 right-1 top-1/2 h-2 -translate-y-1/2 rounded-full bg-white shadow-inner" />
                    <div
                      className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-primary/80"
                      style={{ left: `${priceFillLeft}%`, right: `${priceFillRight}%` }}
                    />
                    <input
                      type="range"
                      min={priceMinLimit}
                      max={priceMaxLimit}
                      step={priceStep}
                      value={draftPriceRange.min}
                      onChange={(event) => updatePriceSlider("min", event.target.value)}
                      className={`price-range-thumb absolute inset-x-0 top-1/2 h-2 w-full -translate-y-1/2 appearance-none bg-transparent ${draftPriceRange.min > priceMaxLimit - (priceMaxLimit - priceMinLimit) * 0.12 ? "z-30" : "z-10"}`}
                      aria-label="Precio mínimo"
                    />
                    <input
                      type="range"
                      min={priceMinLimit}
                      max={priceMaxLimit}
                      step={priceStep}
                      value={draftPriceRange.max}
                      onChange={(event) => updatePriceSlider("max", event.target.value)}
                      className="price-range-thumb absolute inset-x-0 top-1/2 z-20 h-2 w-full -translate-y-1/2 appearance-none bg-transparent"
                      aria-label="Precio máximo"
                    />
                  </div>

                  <div className="mt-2 flex justify-between text-[11px] font-bold text-primary/70">
                    <span>{formatPrice(priceMinLimit)}</span>
                    <span>{formatPrice(priceMaxLimit)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={applyPriceFilter}
                    disabled={!hasDraftPriceChange}
                    className="mt-4 w-full rounded-full bg-primary px-4 py-3 text-sm font-extrabold text-on-primary shadow-soft transition hover:bg-secondary disabled:cursor-not-allowed disabled:bg-white disabled:text-primary/45"
                  >
                    Aplicar precio
                  </button>
                </div>
              )}

              {activeFilters.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="w-full rounded-full bg-white px-4 py-3 text-sm font-bold text-secondary shadow-soft lg:hidden"
                >
                  Limpiar filtros
                </button>
              )}
            </fieldset>
          </aside>

          <section id="catalog-products" className="scroll-mt-32 lg:scroll-mt-56" aria-busy={isPending}>
            <p role="status" className="mb-2 text-sm font-semibold text-primary">{isPending ? "Actualizando productos…" : ""}</p>
            <div className="mb-5 flex flex-col justify-between gap-3 rounded-[1.35rem] bg-white/66 px-4 py-3 shadow-soft sm:flex-row sm:items-center md:mb-6 md:rounded-[1.6rem] md:px-5 md:py-4">
              <div>
                <p className="text-sm font-bold text-on-surface">
                  {totalProducts} {totalProducts === 1 ? "producto encontrado" : "productos encontrados"}
                </p>
                <p className="text-xs text-on-surface-variant">
                  Mostrando {paginatedProducts.length} de {totalProducts} productos.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeFilters.map((filter) => (
                  <button type="button" key={filter.key} onClick={filter.remove} disabled={isPending} aria-label={`Quitar ${filter.label}`} className="rounded-full bg-[#f7efe3] px-3 py-1 text-xs font-bold text-primary">
                    {filter.label} <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            </div>

            {paginatedProducts.length > 0 ? (
              <>
                <div className={`grid sm:grid-cols-2 md:gap-7 xl:grid-cols-3 ${campaignBanner ? "grid-cols-2 gap-3 sm:gap-4" : "grid-cols-1 gap-4"}`}>
                  {paginatedProducts.map((product, index) => (
                    <div key={product.id}>
                      <ProductCard
                        product={product}
                        eager={index < 3}
                        mobileGrid={Boolean(campaignBanner)}
                        sizes={`(min-width: 1280px) 264px, (min-width: 1024px) calc((100vw - 440px) / 2), (min-width: 768px) calc((100vw - 132px) / 2), (min-width: 640px) calc((100vw - 96px) / 2), ${campaignBanner ? "calc((100vw - 60px) / 2)" : "calc(100vw - 56px)"}`}
                      />
                    </div>
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Paginación de productos">
                    <button
                      type="button"
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={isPending || currentPage === 1}
                      className="rounded-full bg-white px-4 py-2 text-sm font-bold text-primary shadow-soft disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        disabled={isPending}
                        onClick={() => goToPage(pageNumber)}
                        className={`h-10 w-10 rounded-full text-sm font-extrabold shadow-soft ${pageNumber === currentPage ? "bg-primary text-on-primary" : "bg-white text-primary"}`}
                        aria-current={pageNumber === currentPage ? "page" : undefined}
                      >
                        {pageNumber}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={isPending || currentPage === totalPages}
                      className="rounded-full bg-white px-4 py-2 text-sm font-bold text-primary shadow-soft disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Siguiente
                    </button>
                  </nav>
                )}
              </>
            ) : (
              <div className="rounded-[2rem] bg-white/72 p-10 text-center shadow-soft">
                <Image
                  src="/brand/illustrations/jirafa.svg"
                  alt="Fimy"
                  width={92}
                  height={140}
                  className="mx-auto mb-5 h-32 w-auto opacity-75"
                />
                <h3 className="font-headline text-xl font-extrabold text-on-surface md:text-2xl">Fimy no encontró algo exacto.</h3>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-on-surface-variant">
Probá con “regalo”, “recién nacido”, “body” o limpiá filtros para volver a ver toda la colección.
                </p>
              </div>
            )}
          </section>
        </div>

      </section>
    </main>
  );
}
