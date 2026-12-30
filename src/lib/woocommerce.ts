import { cache } from "react";
import { sizeMatchesAge, sizesMatchAge, type CatalogAgeGroup } from "@/lib/catalog-age";
import { facetValues } from "@/lib/catalog-facets";
import { getCatalogSearchRank } from "@/lib/catalog-search";
import { parseProductAudiences, productMatchesAudience, type ProductAudience } from "@/lib/catalog-audience";
import type { Category, Product, ProductFilterOptions, ProductVariant } from "@/models/product";
import { CACHE_SECONDS, CACHE_TAGS, normalizeBaseUrl } from "@/lib/cache";
import { normalizeAndSortColors, normalizeAndSortSizes, normalizeColor, normalizeSize } from "@/lib/catalog-taxonomy";
import { productIsInStock } from "@/lib/product-stock";
import { categories as fallbackCategories, products as fallbackProducts } from "@/lib/products";

const WOO_PRODUCT_FIELDS = [
  "id",
  "name",
  "slug",
  "description",
  "short_description",
  "price",
  "regular_price",
  "minifimy_prices",
  "stock_quantity",
  "stock_status",
  "images",
  "categories",
  "tags",
  "attributes",
  "featured",
  "type",
  "meta_data",
].join(",");

const WOO_CATEGORY_FIELDS = ["id", "name", "slug", "description", "parent", "count", "minifimy_parent_slugs"].join(",");
const HIDDEN_CATEGORY_SLUGS = new Set(["sin-categorizar"]);
const WOO_VARIATION_FIELDS = ["id", "price", "regular_price", "minifimy_prices", "stock_quantity", "stock_status", "image", "attributes"].join(",");


export interface StorePaymentMethod {
  id: string;
  title: string;
  description: string;
  instructions?: string;
  enabled: boolean;
}

export interface StoreManualPaymentDetails {
  alias?: string;
  cbu?: string;
  holder?: string;
  bank?: string;
  accountType?: string;
  whatsapp?: string;
  note?: string;
}

export interface StoreShippingMethod {
  id: string;
  methodId: string;
  title: string;
  description: string;
  total: number;
  zoneId?: number;
  instanceId?: number;
}

export interface StoreProductQuery {
  ageGroup?: CatalogAgeGroup;
  audience?: ProductAudience;
  featured?: boolean;
  category?: string;
  perPage?: number;
  page?: number;
  search?: string;
  size?: string | string[];
  color?: string | string[];
  minPrice?: number;
  maxPrice?: number;
  order?: "asc" | "desc";
  orderby?: "date" | "price" | "title" | "menu_order";
}

export interface StoreProductCollection {
  products: Product[];
  total: number;
  totalPages: number;
  page: number;
  perPage: number;
}

export interface StoreCheckoutItem {
  productId: string;
  quantity: number;
  selection?: {
    size?: string;
    color?: string;
    model?: string;
    variationId?: string;
  };
}

export interface StoreCheckoutCustomer {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  notes?: string;
}

export interface CreateStoreOrderInput {
  customer: StoreCheckoutCustomer;
  items: StoreCheckoutItem[];
  paymentMethodId: string;
  shippingMethodId: string;
}

export interface StoreCustomerInput {
  email: string;
  firstName: string;
  lastName?: string;
  password: string;
  phone?: string;
}

export interface StoreReview {
  id: string;
  reviewer: string;
  review: string;
  rating: number;
  dateCreated?: string;
  verified: boolean;
}

export interface CreateStoreReviewInput {
  productId: string;
  reviewer: string;
  email: string;
  review: string;
  rating: number;
}

export interface StoreOrderSummary {
  id: number;
  status: string;
  total: string;
  currency: string;
  dateCreated?: string;
}

export interface StoreOrderPaymentDetails extends StoreOrderSummary {
  orderKey?: string;
  datePaid?: string;
  paymentMethod: string;
  paymentMethodTitle: string;
  paymentInstructions?: string;
  paymentUrl?: string;
  manualPayment?: StoreManualPaymentDetails;
  customerEmail?: string;
  customerPhone?: string;
  items: { id: number; productId?: number; variationId?: number; name: string; quantity: number; total: string }[];
  shippingLines: { id: number; title: string; total: string }[];
}

type WooPaymentGateway = {
  id: string;
  title?: string;
  description?: string;
  enabled?: boolean;
  settings?: Record<string, { value?: string }>;
};

type WooManualPaymentDetails = {
  alias?: string;
  cbu?: string;
  holder?: string;
  bank?: string;
  account_type?: string;
  whatsapp?: string;
  note?: string;
};

type WooShippingZone = {
  id: number;
  name?: string;
};

type WooShippingZoneMethod = {
  id: string;
  instance_id?: number;
  title?: string;
  method_title?: string;
  enabled?: boolean;
  settings?: Record<string, { value?: string }>;
};

type WooProductAttribute = {
  id: number;
  name: string;
  slug: string;
};

type WooProductAttributeTerm = {
  id: number;
  name: string;
  slug: string;
};

type WooOrder = {
  id: number;
  order_key?: string;
  payment_url?: string;
  checkout_payment_url?: string;
};

type WooCustomer = {
  id: number;
  email?: string;
  first_name?: string;
  last_name?: string;
};

type WooProductReview = {
  id: number;
  product_id?: number;
  reviewer?: string;
  review?: string;
  rating?: number;
  date_created?: string;
  verified?: boolean;
};

type WooOrderSummary = {
  id: number;
  status?: string;
  total?: string;
  currency?: string;
  date_created?: string;
  date_paid?: string;
  billing?: { email?: string; phone?: string };
};

type WooLineItem = {
  id: number;
  product_id?: number;
  variation_id?: number;
  name?: string;
  quantity?: number;
  total?: string;
};

type WooShippingLine = {
  id: number;
  method_title?: string;
  total?: string;
};

type WooOrderPaymentDetails = WooOrderSummary & {
  order_key?: string;
  payment_method?: string;
  payment_method_title?: string;
  billing?: { email?: string; phone?: string };
  line_items?: WooLineItem[];
  shipping_lines?: WooShippingLine[];
  payment_url?: string;
  checkout_payment_url?: string;
};

type WordPressAuthResponse = {
  token?: string;
  user_email?: string;
  user_display_name?: string;
  email?: string;
  name?: string;
};

type WordPressUserMe = {
  id?: number;
  name?: string;
  email?: string;
};

function getFrontendOrigin() {
  const frontendUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (!frontendUrl) return undefined;

  try {
    return new URL(frontendUrl).origin;
  } catch {
    return undefined;
  }
}

function getSafePaymentUrl(value?: string) {
  if (!value) return undefined;

  try {
    const paymentUrl = new URL(value);
    if (!["http:", "https:"].includes(paymentUrl.protocol)) return undefined;

    const frontendOrigin = getFrontendOrigin();
    if (STORE_URL && frontendOrigin && paymentUrl.origin === new URL(STORE_URL).origin) {
      return `${frontendOrigin}${paymentUrl.pathname}${paymentUrl.search}${paymentUrl.hash}`;
    }

    return paymentUrl.toString();
  } catch {
    return undefined;
  }
}

function getSettingNumber(value?: string) {
  const normalized = Number(String(value ?? "0").replace(",", "."));
  return Number.isFinite(normalized) ? normalized : 0;
}

async function postWoo<T>(path: string, body: unknown) {
  const url = buildWooUrl(path);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`WooCommerce POST ${path} failed`, response.status, detail);
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

type WooImage = {
  id?: number;
  src?: string;
  alt?: string;
};

type WordPressMedia = {
  id: number;
  source_url?: string;
  media_details?: {
    sizes?: Record<string, { source_url?: string }>;
  };
};

type WooCategory = {
  id: number;
  parent?: number;
  name: string;
  slug: string;
  description?: string;
  count?: number;
  minifimy_parent_slugs?: unknown;
};

type WooProduct = {
  id: number;
  name: string;
  slug: string;
  date_created_gmt?: string;
  menu_order?: number;
  description?: string;
  short_description?: string;
  price?: string;
  regular_price?: string;
  minifimy_prices?: WooMiniFimyPrices;
  stock_quantity?: number | null;
  stock_status?: string;
  catalog_visibility?: string;
  brands?: { name?: string }[];
  images?: WooImage[];
  categories?: WooCategory[];
  tags?: { name?: string; slug?: string }[];
  attributes?: { name?: string; options?: string[] }[];
  featured?: boolean;
  type?: string;
  meta_data?: { key?: string; value?: unknown }[];
};

type WooMiniFimyPrices = {
  list_price?: number | string;
  discount_price?: number | string;
  discount_gateway_ids?: string[];
  discount_label?: string;
  list_label?: string;
};

type WooVariation = {
  id: number;
  price?: string;
  regular_price?: string;
  minifimy_prices?: WooMiniFimyPrices;
  stock_quantity?: number | null;
  stock_status?: string;
  image?: WooImage;
  attributes?: { name?: string; option?: string }[];
};

type WooStoreProductSummary = {
  id: number;
  is_in_stock?: boolean;
  prices?: {
    price?: string;
    regular_price?: string;
    currency_minor_unit?: number;
  };
  attributes?: Array<{
    name?: string;
    taxonomy?: string;
    terms?: Array<{ name?: string }>;
  }>;
  extensions?: {
    minifimy?: WooMiniFimyPrices;
  };
};

type WooStoreCollectionData = {
  price_range?: {
    min_price?: string;
    max_price?: string;
    currency_minor_unit?: number;
  } | null;
};

const catalogPriceSummaryRequests = new Map<string, Promise<WooStoreProductSummary[]>>();
// Bump this value only when the Store API price contract changes. It becomes
// part of Next.js' persistent fetch-cache key, so a deployment cannot keep
// serving responses cached before the WooCommerce extension was enabled.
const CATALOG_PRICE_CONTRACT_VERSION = "2";

const STORE_URL = normalizeBaseUrl(process.env.WOOCOMMERCE_URL ?? process.env.WORDPRESS_URL);
const CONSUMER_KEY = process.env.WOOCOMMERCE_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.WOOCOMMERCE_CONSUMER_SECRET;

function canUseWooCommerce() {
  return Boolean(STORE_URL && CONSUMER_KEY && CONSUMER_SECRET);
}

function buildWordPressUrl(path: string) {
  if (!STORE_URL) return null;
  return new URL(path, `${STORE_URL}/`).toString();
}

async function fetchWordPressJson<T>(path: string, revalidate = CACHE_SECONDS.checkout, tags: string[] = [CACHE_TAGS.checkout]) {
  const url = buildWordPressUrl(path);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      next: { revalidate, tags },
    });

    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function getWordPressNewsletterUrl() {
  return process.env.WORDPRESS_NEWSLETTER_URL ?? buildWordPressUrl("wp-json/minifimy/v1/newsletter");
}

const VISIBLE_ACCENT_CORRECTIONS: Array<[RegExp, string]> = [
  [/\bcatalogo\b/gi, "catálogo"],
  [/\bcategorias\b/gi, "categorías"],
  [/\bmenu\b/gi, "menú"],
  [/\btodavia\b/gi, "todavía"],
  [/\bempeza\b/gi, "empezá"],
  [/\brecien\b/gi, "recién"],
  [/\bguia\b/gi, "guía"],
  [/\benvios\b/gi, "envíos"],
  [/\bpoliticas\b/gi, "políticas"],
  [/\belegi\b/gi, "elegí"],
  [/\benvio\b/gi, "envío"],
  [/\bacompanamiento\b/gi, "acompañamiento"],
  [/\bdetras\b/gi, "detrás"],
  [/\bresenas\b/gi, "reseñas"],
  [/\bpodes\b/gi, "podés"],
  [/\bseleccion\b/gi, "selección"],
  [/\bpequena\b/gi, "pequeña"],
  [/\btambien\b/gi, "también"],
  [/\balgodon\b/gi, "algodón"],
  [/\bcardigans\b/gi, "cárdigans"],
];

function preserveInitialCase(original: string, corrected: string) {
  return original[0] === original[0]?.toUpperCase()
    ? corrected[0].toUpperCase() + corrected.slice(1)
    : corrected;
}

function cleanText(value?: string) {
  let text = value?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() ?? "";
  for (const [pattern, corrected] of VISIBLE_ACCENT_CORRECTIONS) {
    text = text.replace(pattern, (match) => preserveInitialCase(match, corrected));
  }
  return text;
}

function normalizeFilterName(value?: string) {
  return cleanText(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getUniqueSortedValues(values: Array<string | undefined>) {
  return Array.from(new Set(values.map((value) => cleanText(value)).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "es")
  );
}

function getProductMetaValue(product: WooProduct, key: string) {
  return product.meta_data?.find((item) => item.key === key)?.value;
}

function getProductMeta(product: WooProduct, key: string) {
  const value = getProductMetaValue(product, key);
  return typeof value === "string" ? cleanText(value) : "";
}

function getProductAudiences(product: Pick<WooProduct, "meta_data">) {
  return parseProductAudiences(product.meta_data?.find((item) => item.key === "_minifimy_audiences")?.value);
}

const sizeAttributeNames = ["talle", "size", "edad"];
const colorAttributeNames = ["color", "tono", "colour"];

function getProductAttributeOptions(product: WooProduct, names: string[]) {
  return product.attributes?.flatMap(({ name, options }) =>
    names.some((candidate) => normalizeFilterName(name).includes(candidate)) ? options ?? [] : []
  ) ?? [];
}

function buildFilterOptionsFromProducts(products: Product[], categories: Category[], ageGroup?: CatalogAgeGroup): ProductFilterOptions {
  const prices = products
    .flatMap((product) => [product.price, product.prices?.discount, product.prices?.list])
    .filter((price): price is number => Number.isFinite(price) && Number(price) > 0);

  return {
    categories,
    sizes: normalizeAndSortSizes(products.flatMap((product) => product.sizes ?? []))
      .filter((size) => sizeMatchesAge(size, ageGroup)),
    colors: normalizeAndSortColors(products.flatMap((product) => product.colors ?? [])),
    price: {
      min: prices.length ? Math.min(...prices) : 0,
      max: prices.length ? Math.max(...prices) : 0,
    },
  };
}

function getSafeImage(src?: string) {
  if (!src) return null;

  try {
    const parsed = new URL(src);
    return ["http:", "https:"].includes(parsed.protocol) ? src : null;
  } catch {
    return src.startsWith("/") ? src : null;
  }
}

function getPreferredMediaSource(media: WordPressMedia) {
  const sizes = media.media_details?.sizes;
  return (
    sizes?.woocommerce_single?.source_url ??
    sizes?.medium_large?.source_url ??
    sizes?.large?.source_url ??
    media.source_url
  );
}

async function getMediaSources(images: WooImage[]) {
  const ids = Array.from(new Set(images.map((image) => image.id).filter((id): id is number => Number.isFinite(id))));
  if (ids.length === 0) return new Map<number, string>();

  const chunks = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => ids.slice(index * 100, index * 100 + 100));
  const responses = await Promise.all(
    chunks.map((chunk) => {
      const params = new URLSearchParams({
        include: chunk.join(","),
        per_page: "100",
        _fields: "id,source_url,media_details",
      });
      return fetchWordPressJson<WordPressMedia[]>(
        `wp-json/wp/v2/media?${params.toString()}`,
        CACHE_SECONDS.products,
        [CACHE_TAGS.products],
      );
    }),
  );

  return new Map(
    responses
      .flatMap((items) => items ?? [])
      .map((media) => [media.id, getPreferredMediaSource(media)] as const)
      .filter((entry): entry is readonly [number, string] => Boolean(entry[1])),
  );
}

function buildWooUrl(path: string, params: Record<string, string | number | boolean> = {}) {
  if (!STORE_URL || !CONSUMER_KEY || !CONSUMER_SECRET) return null;

  const url = new URL(`${STORE_URL}/wp-json/wc/v3/${path}`);
  url.searchParams.set("consumer_key", CONSUMER_KEY);
  url.searchParams.set("consumer_secret", CONSUMER_SECRET);

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  return url;
}

function getPriceNumber(value?: string | number | null) {
  const price = Number(value ?? 0);
  return Number.isFinite(price) && price > 0 ? price : 0;
}

function getMiniFimyPrices(source: { price?: string; regular_price?: string; minifimy_prices?: WooMiniFimyPrices }) {
  const base = getPriceNumber(source.price) || getPriceNumber(source.regular_price);
  const list = getPriceNumber(source.minifimy_prices?.list_price) || getPriceNumber(source.regular_price) || base;
  const discount = getPriceNumber(source.minifimy_prices?.discount_price);
  const validDiscount = discount > 0 && list > 0 && discount < list ? discount : undefined;
  const displayBase = validDiscount ?? (list > 1 ? list : base);

  return {
    base: displayBase,
    list: list > 0 ? list : undefined,
    discount: validDiscount,
    discountGatewayIds: Array.isArray(source.minifimy_prices?.discount_gateway_ids)
      ? source.minifimy_prices.discount_gateway_ids
      : undefined,
    discountLabel: source.minifimy_prices?.discount_label,
    listLabel: source.minifimy_prices?.list_label,
  };
}

function mapWooProduct(product: WooProduct, mediaSources = new Map<number, string>()): Product {
  const visibleCategories = product.categories?.filter(
    (category) => !HIDDEN_CATEGORY_SLUGS.has(category.slug),
  ) ?? [];
  const categorySlugs = visibleCategories.map((category) => category.slug).filter(Boolean);
  const categoryIds = visibleCategories.map((category) => String(category.id)).filter(Boolean);
  const category = categorySlugs[0] ?? "catalogo";
  const images = product.images?.map((image) => getSafeImage(mediaSources.get(image.id ?? -1) ?? image.src)).filter(Boolean) as string[] | undefined;
  const sizes = getProductAttributeOptions(product, sizeAttributeNames);
  const colors = getProductAttributeOptions(product, colorAttributeNames);
  const models = product.attributes?.find((attribute) => {
    const name = normalizeFilterName(attribute.name);
    return name.includes("modelo") || name.includes("model") || name.includes("diseno") || name.includes("estampa") || name.includes("dibujo");
  })?.options;

  const prices = getMiniFimyPrices(product);
  const tagSlugs = product.tags?.map((tag) => tag.slug).filter(Boolean) as string[] | undefined;
  const tagNames = product.tags?.map((tag) => tag.name).filter(Boolean) as string[] | undefined;

  return {
    id: String(product.id),
    name: product.name,
    slug: product.slug,
    description: cleanText(product.short_description) || cleanText(product.description),
    material: getProductMeta(product, "_minifimy_material") || undefined,
    care: getProductMeta(product, "_minifimy_care") || undefined,
    fit: getProductMeta(product, "_minifimy_fit") || undefined,
    includes: getProductMeta(product, "_minifimy_includes") || undefined,
    price: prices.base,
    prices,
    type: product.type,
    images: images && images.length > 0 ? images : ["/products/flatlay-01.jpg"],
    category,
    categoryId: categoryIds[0],
    categorySlugs,
    categoryIds,
    stock: product.stock_status === "outofstock" ? 0 : product.stock_quantity ?? (product.stock_status === "instock" ? 1 : 0),
    stockStatus: product.stock_status,
    badge: product.tags?.find((tag) => !tag.slug?.startsWith("home-"))?.name ?? product.tags?.[0]?.name,
    tagSlugs,
    tagNames,
    audiences: getProductAudiences(product),
    sizes: normalizeAndSortSizes(sizes),
    colors: normalizeAndSortColors(colors),
    models: getUniqueSortedValues(models ?? []),
  };
}

function getVariationOption(variation: WooVariation, names: string[]) {
  return variation.attributes?.find((attribute) => {
    const name = normalizeFilterName(attribute.name);
    return names.some((item) => name.includes(item));
  })?.option;
}

function mapWooVariation(variation: WooVariation): ProductVariant {
  const variationAttributes = variation.attributes
    ?.map((attribute) => ({
      attribute: attribute.name ?? "",
      value: cleanText(attribute.option),
    }))
    .filter((attribute) => attribute.attribute && attribute.value);

  return {
    id: String(variation.id),
    size: normalizeSize(cleanText(getVariationOption(variation, ["talle", "size", "edad"]))),
    color: normalizeColor(cleanText(getVariationOption(variation, ["color", "tono"]))),
    model: cleanText(getVariationOption(variation, ["modelo", "model", "diseno", "estampa", "dibujo"])),
    variationAttributes,
    image: getSafeImage(variation.image?.src) ?? undefined,
    price: getMiniFimyPrices(variation).base || undefined,
    prices: getMiniFimyPrices(variation),
    stock: variation.stock_status === "outofstock" ? 0 : variation.stock_quantity ?? (variation.stock_status === "instock" ? 1 : 0),
    stockStatus: variation.stock_status,
  };
}

function mergeProductVariants(product: Product, variants: ProductVariant[]): Product {
  if (variants.length === 0) return product;

  const validPrices = variants
    .map((variant) => variant.prices)
    .filter((prices): prices is NonNullable<ProductVariant["prices"]> => Boolean(prices?.base && prices.base > 1));
  const bestPrices = validPrices.sort((first, second) => first.base - second.base)[0];
  const bestPrice = bestPrices?.base ?? variants.map((variant) => variant.price).find((price) => price && price > 1) ?? product.price;
  const variantImages = variants.map((variant) => variant.image).filter(Boolean) as string[];
  const images = Array.from(new Set([...product.images, ...variantImages]));
  const sizes = normalizeAndSortSizes([...(product.sizes ?? []), ...variants.map((variant) => variant.size)]);
  const colors = normalizeAndSortColors([...(product.colors ?? []), ...variants.map((variant) => variant.color)]);
  const models = getUniqueSortedValues([...(product.models ?? []), ...variants.map((variant) => variant.model)]);

  const availableVariants = variants.filter((variant) => variant.stockStatus !== "outofstock" && (variant.stock === undefined || variant.stock > 0));
  const variantStock = variants.reduce((total, variant) => total + (variant.stock && variant.stock > 0 ? variant.stock : 0), 0);

  return {
    ...product,
    images,
    sizes: sizes.length > 0 ? sizes : product.sizes,
    colors: colors.length > 0 ? colors : product.colors,
    models: models.length > 0 ? models : product.models,
    price: bestPrice,
    prices: bestPrices ?? product.prices,
    stock: availableVariants.length > 0 ? Math.max(variantStock, 1) : 0,
    stockStatus: availableVariants.length > 0 ? "instock" : "outofstock",
    variants,
  };
}

function getStoreMoneyValue(value?: string, minorUnit = 2) {
  const amount = Number(value ?? 0) / (10 ** minorUnit);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function getCatalogPriceSummaries(productIds: string[], feedPhase?: "regular" | "black-friday" | "after-black-friday") {
  const ids = Array.from(new Set(productIds.filter(Boolean))).sort((first, second) => Number(first) - Number(second));
  if (ids.length === 0) return Promise.resolve([]);

  const include = ids.join(",");
  const requestKey = feedPhase ? `${feedPhase}:${include}` : include;
  const existingRequest = catalogPriceSummaryRequests.get(requestKey);
  if (existingRequest) return existingRequest;

  const params = new URLSearchParams({
    include,
    per_page: String(Math.min(ids.length, 100)),
    minifimy_price_contract: CATALOG_PRICE_CONTRACT_VERSION,
  });
  if (feedPhase) params.set("minifimy_feed_phase", feedPhase);
  const request = fetchWordPressJson<WooStoreProductSummary[]>(
    `wp-json/wc/store/v1/products?${params.toString()}`,
    feedPhase ? 300 : CACHE_SECONDS.products,
    [CACHE_TAGS.products],
  ).then((products) => products ?? []);
  catalogPriceSummaryRequests.set(requestKey, request);

  const removeCompletedRequest = () => {
    if (catalogPriceSummaryRequests.get(requestKey) === request) {
      catalogPriceSummaryRequests.delete(requestKey);
    }
  };
  void request.then(removeCompletedRequest, removeCompletedRequest);

  return request;
}

function mergeCatalogPriceSummary(product: Product, summary?: WooStoreProductSummary): Product {
  if (!summary?.prices) return product;

  const minorUnit = summary.prices.currency_minor_unit ?? 2;
  const current = getStoreMoneyValue(summary.prices.price, minorUnit);
  const regular = getStoreMoneyValue(summary.prices.regular_price, minorUnit);
  const extendedList = getPriceNumber(summary.extensions?.minifimy?.list_price);
  const extendedDiscount = getPriceNumber(summary.extensions?.minifimy?.discount_price);
  const list = extendedList > 1
    ? extendedList
    : regular > 1
      ? regular
      : product.prices?.list;
  const existingDiscount = product.prices?.discount ?? 0;
  const discount = extendedDiscount > 0 && list && extendedDiscount < list
    ? extendedDiscount
    : existingDiscount > 0 && list && existingDiscount < list
      ? existingDiscount
      : undefined;
  const base = discount ?? (list && list > 1 ? list : current > 1 ? current : product.prices?.base ?? product.price);
  const getAttributeTerms = (names: string[]) => summary.attributes
    ?.find((attribute) => {
      const attributeLabel = [attribute.name, attribute.taxonomy].filter(Boolean).join(" ");
      const name = normalizeFilterName(attributeLabel);
      return names.some((candidate) => name.includes(candidate));
    })
    ?.terms?.map((term) => cleanText(term.name)).filter(Boolean) ?? [];
  const sizes = normalizeAndSortSizes([...(product.sizes ?? []), ...getAttributeTerms(sizeAttributeNames)]);
  const colors = normalizeAndSortColors([...(product.colors ?? []), ...getAttributeTerms(colorAttributeNames)]);
  const models = getUniqueSortedValues([
    ...(product.models ?? []),
    ...getAttributeTerms(["modelo", "model", "diseno", "estampa", "dibujo"]),
  ]);

  return {
    ...product,
    price: base,
    sizes,
    colors,
    models,
    prices: {
      ...product.prices,
      base,
      list,
      discount,
    },
    stock: typeof summary.is_in_stock === "boolean"
      ? (summary.is_in_stock ? Math.max(product.stock, 1) : 0)
      : product.stock,
    stockStatus: typeof summary.is_in_stock === "boolean"
      ? (summary.is_in_stock ? "instock" : "outofstock")
      : product.stockStatus,
  };
}

async function getStoreProductVariations(productId: string, revalidate = CACHE_SECONDS.products) {
  if (!canUseWooCommerce()) return [];

  const data = await fetchWoo<WooVariation[]>(
    `products/${productId}/variations`,
    { per_page: 100, _fields: WOO_VARIATION_FIELDS },
    revalidate,
    [CACHE_TAGS.products]
  );

  const mediaSources = await getMediaSources((data ?? []).flatMap((variation) => variation.image ? [variation.image] : []));
  return (data ?? []).map((variation) => {
    const mapped = mapWooVariation(variation);
    const optimizedImage = mediaSources.get(variation.image?.id ?? -1);
    return optimizedImage ? { ...mapped, image: optimizedImage } : mapped;
  });
}

function mapWooCategory(category: WooCategory): Category {
  const menuParentSlugs = Array.isArray(category.minifimy_parent_slugs)
    ? Array.from(new Set(category.minifimy_parent_slugs.map((slug) => String(slug).trim()).filter(Boolean)))
    : [];

  return {
    id: String(category.id),
    parentId: category.parent ? String(category.parent) : undefined,
    name: category.name,
    slug: category.slug,
    description: cleanText(category.description) || `Productos MiniFimy de ${category.name}.`,
    productCount: Number.isFinite(category.count) ? Math.max(0, Number(category.count)) : undefined,
    menuParentSlugs,
  };
}

function mapWooReview(review: WooProductReview): StoreReview {
  return {
    id: String(review.id),
    reviewer: cleanText(review.reviewer) || "Familia MiniFimy",
    review: cleanText(review.review),
    rating: Math.min(Math.max(Number(review.rating) || 0, 0), 5),
    dateCreated: review.date_created,
    verified: Boolean(review.verified),
  };
}

function mapWooOrderSummary(order: WooOrderSummary): StoreOrderSummary {
  return {
    id: order.id,
    status: order.status ?? "pending",
    total: order.total ?? "0",
    currency: order.currency ?? "ARS",
    dateCreated: order.date_created,
  };
}

async function fetchWooResponse(path: string, params: Record<string, string | number | boolean>, revalidate: number, tags: string[]) {
  const url = buildWooUrl(path, params);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      next: { revalidate, tags },
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`WooCommerce ${path} failed`, response.status, detail);
      return null;
    }

    return response;
  } catch {
    return null;
  }
}

async function fetchWoo<T>(path: string, params: Record<string, string | number | boolean>, revalidate: number, tags: string[]) {
  const response = await fetchWooResponse(path, params, revalidate, tags);
  if (!response) return null;

  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function getWordPressJson<T>(path: string, token?: string) {
  const url = buildWordPressUrl(path);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function postWordPressJson<T>(path: string, body: unknown) {
  const configuredUrl = path.startsWith("http") ? path : buildWordPressUrl(path);
  if (!configuredUrl) return null;

  try {
    const response = await fetch(configuredUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function getProductQueryParams(options: StoreProductQuery = {}) {
  return {
    per_page: options.perPage ?? 24,
    page: options.page ?? 1,
    status: "publish",
    _fields: WOO_PRODUCT_FIELDS,
    ...(options.featured ? { featured: true } : {}),
    ...(options.category ? { category: options.category } : {}),
    ...(options.minPrice ? { min_price: options.minPrice } : {}),
    ...(options.maxPrice ? { max_price: options.maxPrice } : {}),
    ...(options.order ? { order: options.order } : {}),
    ...(options.orderby ? { orderby: options.orderby } : {}),
  };
}

type CatalogEntry = { product: Product; date?: string; menuOrder?: number };

const readCatalogEntries = cache(async (category?: string, featured?: boolean): Promise<CatalogEntry[] | null> => {
  if (!canUseWooCommerce()) {
    const categorySlug = fallbackCategories.find(({ id }) => id === category)?.slug;
    return fallbackProducts
      .filter((product) => !category || product.category === categorySlug || product.categoryIds?.includes(category) || product.categoryId === category)
      .map((product) => ({ product }));
  }

  const entries: CatalogEntry[] = [];
  const perPage = 100;
  for (let page = 1; ; page++) {
    const response = await fetchWooResponse("products", {
      status: "publish", page, per_page: perPage, orderby: "id", order: "asc",
      _fields: "id,name,slug,price,regular_price,minifimy_prices,stock_status,attributes,categories,meta_data,date_created_gmt,menu_order",
      ...(category ? { category } : {}),
      ...(featured ? { featured: true } : {}),
    }, CACHE_SECONDS.products, [CACHE_TAGS.products, CACHE_TAGS.categories]);
    const batch = await response?.json().catch(() => null) as WooProduct[] | null | undefined;
    if (!Array.isArray(batch)) return null;

    const products = batch.map((item) => mapWooProduct(item));
    // Some variable products expose a placeholder price on the REST endpoint.
    const summaries = await getCatalogPriceSummaries(products
      .filter((product) => (product.prices?.list ?? product.price) <= 1)
      .map((product) => product.id));
    const byId = new Map(summaries.map((summary) => [String(summary.id), summary]));
    products.forEach((raw, index) => {
      const product = mergeCatalogPriceSummary(raw, byId.get(raw.id));
      if (product.price > 1 || (product.prices?.list ?? 0) > 1) {
        entries.push({ product, date: batch[index].date_created_gmt, menuOrder: batch[index].menu_order });
      }
    });

    const totalPages = Number(response?.headers.get("x-wp-totalpages"));
    if (totalPages > 0 ? page >= totalPages : batch.length < perPage) return entries;
  }
});

function matchesCatalogFacet(values: string[] | undefined, selected: string[], normalize: (value: string) => string) {
  return !selected.length || values?.some((value) => selected.includes(normalizeFilterName(normalize(value))));
}

export async function getCatalogBrowse(
  options: StoreProductQuery,
  categories: Category[] = [],
): Promise<{ collection: StoreProductCollection; filterOptions: ProductFilterOptions }> {
  const ageGroup = options.ageGroup ?? (options.audience === "bebes" ? "bebes" : options.audience ? "ninos" : undefined);
  const perPage = Number.isFinite(options.perPage) ? Math.min(Math.max(Math.floor(options.perPage!), 1), 100) : 12;
  const requestedPage = Number.isFinite(options.page) ? Math.max(1, Math.floor(options.page!)) : 1;
  const categoryIds = options.category?.split(",").filter(Boolean) ?? [];
  const batches = await Promise.all((categoryIds.length ? categoryIds : [undefined])
    .map((category) => readCatalogEntries(category, options.featured)));
  const entriesById = new Map<string, CatalogEntry>();
  if (batches.every((batch) => batch !== null)) {
    for (const entry of batches.flat()) entriesById.set(entry.product.id, entry);
  }
  const query = options.search?.trim() ?? "";
  const scoped = Array.from(entriesById.values(), (entry) => ({ ...entry, rank: getCatalogSearchRank(entry.product, query) }))
    .filter(({ product, rank }) =>
      rank > 0 && (!ageGroup || sizesMatchAge(product.sizes, ageGroup)) &&
      productMatchesAudience(product.audiences, options.audience)
    );

  const sizes = facetValues(options.size).map(normalizeSize);
  const eligibleSizes = sizes.filter((size) => sizeMatchesAge(size, ageGroup)).map(normalizeFilterName);
  const colors = facetValues(options.color).map((color) => normalizeFilterName(normalizeColor(color)));
  const matchesSize = (product: Product) =>
    (!sizes.length || eligibleSizes.length > 0) && matchesCatalogFacet(product.sizes, eligibleSizes, normalizeSize);
  const matchesColor = (product: Product) => matchesCatalogFacet(product.colors, colors, normalizeColor);
  const priceOf = (product: Product) => product.prices?.list ?? product.price;
  const matchesPrice = (product: Product) =>
    (options.minPrice === undefined || priceOf(product) >= options.minPrice) &&
    (options.maxPrice === undefined || priceOf(product) <= options.maxPrice);
  const matches = scoped.filter(({ product }) => matchesSize(product) && matchesColor(product) && matchesPrice(product));
  const direction = options.order === "desc" ? -1 : 1;
  matches.sort((a, b) => {
    if (options.orderby === "price") return direction * (priceOf(a.product) - priceOf(b.product));
    if (options.orderby === "date") return direction * (a.date ?? "").localeCompare(b.date ?? "");
    if (options.orderby === "title") return direction * a.product.name.localeCompare(b.product.name, "es");
    return b.rank - a.rank || (a.menuOrder ?? 0) - (b.menuOrder ?? 0);
  });

  const total = matches.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(requestedPage, totalPages);
  const pageProducts = matches.slice((page - 1) * perPage, page * perPage).map(({ product }) => product);
  let products = pageProducts;
  if (canUseWooCommerce() && pageProducts.length) {
    const ids = pageProducts.map(({ id }) => id);
    const data = await fetchWoo<WooProduct[]>("products", {
      ...getProductQueryParams({ perPage: ids.length }),
      include: ids.join(","), orderby: "include",
    }, CACHE_SECONDS.products, [CACHE_TAGS.products]);
    const hydrated = await hydrateCatalogProducts(data ?? []);
    const byId = new Map(hydrated.map((product) => [product.id, product]));
    products = ids.flatMap((id) => byId.get(id) ?? []);
  }

  const optionsFromScope = buildFilterOptionsFromProducts(scoped.map(({ product }) => product), categories, ageGroup);
  const filterOptions = {
    ...optionsFromScope,
    sizes: normalizeAndSortSizes(
      scoped.filter(({ product }) => matchesColor(product) && matchesPrice(product))
        .flatMap(({ product }) => product.sizes ?? [])
    ).filter((size) => sizeMatchesAge(size, ageGroup)),
    colors: normalizeAndSortColors(
      scoped.filter(({ product }) => matchesSize(product) && matchesPrice(product))
        .flatMap(({ product }) => product.colors ?? [])
    ),
  };
  return { collection: { products, total, totalPages, page, perPage }, filterOptions };
}

/** Read only IDs, size attributes and audience metadata in cached batches; never fetch product variations. */
async function getEligibleProductIds(ageGroup?: CatalogAgeGroup, audience?: ProductAudience) {
  const ids: number[] = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const response = await fetchWooResponse("products", {
      status: "publish", per_page: 100, page, _fields: "id,attributes,meta_data", orderby: "id", order: "asc",
    }, CACHE_SECONDS.products, [CACHE_TAGS.products]);
    if (!response) return [];
    const products = await response.json() as Pick<WooProduct, "id" | "attributes" | "meta_data">[];
    totalPages = Number(response.headers.get("x-wp-totalpages") ?? 1);
    for (const product of products) {
      const sizes = product.attributes?.filter((attribute) => /talle|size|edad/.test(normalizeFilterName(attribute.name)))
        .flatMap((attribute) => attribute.options ?? []);
      if (
        (!ageGroup || sizesMatchAge(sizes, ageGroup)) &&
        productMatchesAudience(getProductAudiences(product), audience)
      ) {
        ids.push(product.id);
      }
    }
  }
  return ids;
}

export async function getStoreProductCollection(options: StoreProductQuery = {}): Promise<StoreProductCollection> {
  options = { ...options, ageGroup: options.ageGroup ?? (options.audience === "bebes" ? "bebes" : options.audience ? "ninos" : undefined) };
  const page = Number.isFinite(options.page) ? Math.max(1, Math.floor(options.page!)) : 1;
  const perPage = Number.isFinite(options.perPage) ? Math.min(Math.max(Math.floor(options.perPage!), 1), 100) : 12;
  const empty = { products: [], total: 0, totalPages: 1, page, perPage };
  const requestedSizes = facetValues(options.size).map(normalizeSize);
  const sizes = requestedSizes.filter((size) => sizeMatchesAge(size, options.ageGroup));
  if (requestedSizes.length && !sizes.length) return empty;
  if (!canUseWooCommerce() || options.search?.trim() || sizes.length || facetValues(options.color).length || options.category?.includes(",")) {
    return (await getCatalogBrowse(options)).collection;
  }

  const eligibleIds = options.ageGroup || options.audience
    ? await getEligibleProductIds(options.ageGroup, options.audience)
    : undefined;
  if (eligibleIds && !eligibleIds.length) return empty;

  const query: ReturnType<typeof getProductQueryParams> & { include?: string } =
    getProductQueryParams({ ...options, page, perPage });
  if (eligibleIds) query.include = eligibleIds.join(",");

  const response = await fetchWooResponse("products", query, CACHE_SECONDS.products, [CACHE_TAGS.products]);
  if (!response) return empty;
  const data = (await response.json().catch(() => [])) as WooProduct[];
  const products = (await hydrateCatalogProducts(data))
    .filter((product) => product.price > 1 || Boolean(product.prices?.list || product.prices?.discount));
  const total = Number(response.headers.get("x-wp-total") ?? products.length);
  const totalPages = Number(response.headers.get("x-wp-totalpages") ?? Math.ceil(total / perPage));
  return { products, total, totalPages: Math.max(1, totalPages), page, perPage };
}

async function hydrateCatalogProducts(data: WooProduct[]) {
  const [mediaSources, priceSummaries] = await Promise.all([
    getMediaSources(data.flatMap((product) => product.images ?? [])),
    getCatalogPriceSummaries(data.map((product) => String(product.id))),
  ]);
  const summariesById = new Map(priceSummaries.map((summary) => [String(summary.id), summary]));
  return data.map((product) => mergeCatalogPriceSummary(mapWooProduct(product, mediaSources), summariesById.get(String(product.id))));
}

export async function getStoreProducts(options: StoreProductQuery = {}) {
  const collection = await getStoreProductCollection(options);
  return collection.products;
}

export async function getFeaturedStoreProducts() {
  const [collection, featuredCollection] = await Promise.all([
    getStoreProductCollection({ perPage: 48 }),
    getStoreProductCollection({ featured: true, perPage: 12 }),
  ]);
  const homeTaggedProducts = collection.products.filter((product) =>
    product.tagSlugs?.some((tag) => tag.startsWith("home-"))
  );
  const mergedProducts = [...homeTaggedProducts, ...featuredCollection.products, ...collection.products].filter(
    (product, index, products) => products.findIndex((item) => item.id === product.id) === index
  );

  if (mergedProducts.length > 0) return mergedProducts.slice(0, 48);

  return canUseWooCommerce() ? [] : fallbackProducts.slice(0, 6);
}

export async function getNewestStoreProducts(limit = 15) {
  const products = await getStoreProducts({
    perPage: limit,
    orderby: "date",
    order: "desc",
  });

  const inStockProducts = products.filter(productIsInStock);
  if (inStockProducts.length > 0) return inStockProducts.slice(0, limit);

  return canUseWooCommerce() ? [] : fallbackProducts.slice(0, limit);
}



async function getWooAttributeTerms(attribute: WooProductAttribute | undefined) {
  if (!attribute) return [];

  const terms = await fetchWoo<WooProductAttributeTerm[]>(
    `products/attributes/${attribute.id}/terms`,
    { per_page: 100 },
    CACHE_SECONDS.categories,
    [CACHE_TAGS.categories]
  );

  return getUniqueSortedValues((terms ?? []).map((term) => term.name));
}

async function getStoreCatalogPriceRange() {
  const data = await fetchWordPressJson<WooStoreCollectionData>(
    "wp-json/wc/store/v1/products/collection-data?calculate_price_range=true",
    CACHE_SECONDS.products,
    [CACHE_TAGS.products],
  );
  const range = data?.price_range;
  if (!range) return null;

  const minorUnit = range.currency_minor_unit ?? 2;
  const min = getStoreMoneyValue(range.min_price, minorUnit);
  const max = getStoreMoneyValue(range.max_price, minorUnit);
  return max > min ? { min, max } : null;
}

export async function getStoreProductFilters(scope: Pick<StoreProductQuery, "category" | "ageGroup" | "audience"> = {}): Promise<ProductFilterOptions> {
  const ageGroup = scope.ageGroup ?? (scope.audience === "bebes" ? "bebes" : scope.audience ? "ninos" : undefined);
  const fallback = buildFilterOptionsFromProducts(fallbackProducts, fallbackCategories);
  if (!canUseWooCommerce()) {
    if (!scope.category && !scope.ageGroup && !scope.audience) return fallback;
    const collection = await getStoreProductCollection({ ...scope, perPage: 100 });
    return buildFilterOptionsFromProducts(collection.products, fallback.categories, ageGroup);
  }

  if (scope.category || scope.ageGroup || scope.audience) {
    const [categories, collection] = await Promise.all([
      getStoreCategories(),
      getStoreProductCollection({ ...scope, perPage: 100 }),
    ]);
    return buildFilterOptionsFromProducts(collection.products, categories, ageGroup);
  }

  const [categories, attributes, priceRange] = await Promise.all([
    getStoreCategories(),
    fetchWoo<WooProductAttribute[]>(
      "products/attributes",
      { per_page: 100 },
      CACHE_SECONDS.categories,
      [CACHE_TAGS.categories],
    ),
    getStoreCatalogPriceRange(),
  ]);

  const sizeAttribute = (attributes ?? []).find((attribute) => {
    const name = normalizeFilterName(`${attribute.name} ${attribute.slug}`);
    return name.includes("talle") || name.includes("size") || name.includes("edad");
  });
  const colorAttribute = (attributes ?? []).find((attribute) => {
    const name = normalizeFilterName(`${attribute.name} ${attribute.slug}`);
    return name.includes("color") || name.includes("tono");
  });

  const [sizesFromWoo, colorsFromWoo] = await Promise.all([
    getWooAttributeTerms(sizeAttribute),
    getWooAttributeTerms(colorAttribute),
  ]);

  return {
    categories,
    sizes: normalizeAndSortSizes(sizesFromWoo.length > 0 ? sizesFromWoo : fallback.sizes),
    colors: normalizeAndSortColors(colorsFromWoo.length > 0 ? colorsFromWoo : fallback.colors),
    price: priceRange ?? fallback.price,
  };
}

export async function getStoreCategories(fallbackOnError = true) {
  if (!canUseWooCommerce()) {
    return fallbackCategories.filter((category) => !HIDDEN_CATEGORY_SLUGS.has(category.slug));
  }

  const data = await fetchWoo<WooCategory[]>(
    "products/categories",
    { per_page: 100, hide_empty: false, _fields: WOO_CATEGORY_FIELDS },
    CACHE_SECONDS.categories,
    [CACHE_TAGS.categories]
  );

  const categories = data?.map(mapWooCategory) ?? (fallbackOnError ? fallbackCategories : []);
  const isMenuChild = (candidate: Category, parent: Category) =>
    candidate.parentId === parent.id || candidate.menuParentSlugs?.includes(parent.slug) === true;
  const hasProducts = (category: Category, visited = new Set<string>()): boolean => {
    if (visited.has(category.id)) return false;
    visited.add(category.id);
    if (category.productCount === undefined || category.productCount > 0) return true;
    return categories
      .filter((candidate) => isMenuChild(candidate, category))
      .some((child) => hasProducts(child, new Set(visited)));
  };
  return categories.filter((category) =>
    !HIDDEN_CATEGORY_SLUGS.has(category.slug) && hasProducts(category)
  );
}

export async function getStoreProductIdBySlug(slug: string) {
  if (!canUseWooCommerce()) {
    return fallbackProducts.find((product) => product.slug === slug)?.id;
  }

  const data = await fetchWoo<Array<{ id: number }>>(
    "products",
    { slug, per_page: 1, status: "publish", _fields: "id" },
    CACHE_SECONDS.products,
    [CACHE_TAGS.products]
  );

  return data?.[0] ? String(data[0].id) : undefined;
}

export async function getStoreProductBySlug(slug: string) {
  if (!canUseWooCommerce()) {
    return fallbackProducts.find((product) => product.slug === slug);
  }

  const data = await fetchWoo<WooProduct[]>(
    "products",
    {
      slug,
      per_page: 1,
      status: "publish",
      _fields: WOO_PRODUCT_FIELDS,
    },
    CACHE_SECONDS.products,
    [CACHE_TAGS.products]
  );

  if (!data?.[0]) return undefined;

  const mediaSources = await getMediaSources(data[0].images ?? []);
  const product = mapWooProduct(data[0], mediaSources);
  const variants = await getStoreProductVariations(product.id, CACHE_SECONDS.products);
  return mergeProductVariants(product, variants);
}

export async function getStoreProductsByCategory(slug: string) {
  const categories = await getStoreCategories();
  const category = categories.find((item) => item.slug === slug);

  if (!category) return [];

  const matchesCategory = (product: Product) => {
    return (
      product.category === slug ||
      product.categoryId === category.id ||
      product.categorySlugs?.includes(slug) ||
      product.categoryIds?.includes(category.id)
    );
  };

  if (!canUseWooCommerce()) {
    const allProducts = await getStoreProducts({ perPage: 100 });
    return allProducts.filter(matchesCategory);
  }

  const productsByWooCategory = await getStoreProducts({ category: category.id, perPage: 100 });
  if (productsByWooCategory.length > 0) return productsByWooCategory;

  const allProducts = await getStoreProducts({ perPage: 100 });
  return allProducts.filter(matchesCategory);
}

export async function createStoreCustomer(input: StoreCustomerInput) {
  const customer = await postWoo<WooCustomer>("customers", {
    email: input.email,
    first_name: input.firstName,
    last_name: input.lastName,
    username: input.email,
    password: input.password,
    billing: {
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone,
    },
  });

  if (!customer) return null;
  return { id: customer.id, email: customer.email, firstName: customer.first_name, lastName: customer.last_name };
}

export async function loginStoreCustomer(email: string, password: string) {
  const session = await postWordPressJson<WordPressAuthResponse>("wp-json/minifimy/v1/auth/login", {
    email,
    password,
  });
  const jwtEndpoint = process.env.WORDPRESS_AUTH_TOKEN_ENDPOINT || "wp-json/jwt-auth/v1/token";
  const jwtSession = session?.token
    ? session
    : await postWordPressJson<WordPressAuthResponse>(jwtEndpoint, {
        username: email,
        password,
      });

  if (!jwtSession?.token) return null;
  return {
    token: jwtSession.token,
    email: jwtSession.email ?? jwtSession.user_email ?? email,
    name: jwtSession.name ?? jwtSession.user_display_name,
  };
}

export async function verifyWordPressCustomerToken(token: string) {
  const minifimyUser = await getWordPressJson<WordPressUserMe>("wp-json/minifimy/v1/auth/me", token);
  if (minifimyUser?.email) return minifimyUser;

  const user = await getWordPressJson<WordPressUserMe>("wp-json/wp/v2/users/me", token);
  if (!user?.email) return null;
  return user;
}

export async function getStoreCustomerByEmail(email: string) {
  const customers = await fetchWoo<WooCustomer[]>(
    "customers",
    { email, per_page: 1 },
    0,
    [CACHE_TAGS.checkout]
  );
  return customers?.[0] ?? null;
}

export async function getStoreOrdersForCustomerEmail(email: string) {
  const customer = await getStoreCustomerByEmail(email);
  const [customerOrders, recentOrders] = await Promise.all([
    customer?.id
      ? fetchWoo<WooOrderSummary[]>("orders", { customer: customer.id, per_page: 20 }, 0, [CACHE_TAGS.checkout])
      : Promise.resolve([]),
    fetchWoo<WooOrderSummary[]>("orders", { per_page: 50, orderby: "date", order: "desc" }, 0, [CACHE_TAGS.checkout]),
  ]);

  const normalizedEmail = email.trim().toLowerCase();
  const emailOrders = (recentOrders ?? []).filter(
    (order) => order.billing?.email?.trim().toLowerCase() === normalizedEmail
  );
  const mergedOrders = [...(customerOrders ?? []), ...emailOrders].filter(
    (order, index, orders) => orders.findIndex((item) => item.id === order.id) === index
  );

  return mergedOrders.map(mapWooOrderSummary);
}

export async function getStoreProductReviews(productId: string) {
  if (!canUseWooCommerce()) return [];

  const reviews = await fetchWoo<WooProductReview[]>(
    "products/reviews",
    { product: Number(productId), per_page: 12, status: "approved" },
    CACHE_SECONDS.products,
    [CACHE_TAGS.products]
  );

  return (reviews ?? []).map(mapWooReview).filter((review) => review.review);
}

export async function createStoreProductReview(input: CreateStoreReviewInput) {
  const review = await postWoo<WooProductReview>("products/reviews", {
    product_id: Number(input.productId),
    reviewer: input.reviewer,
    reviewer_email: input.email,
    review: input.review,
    rating: input.rating,
  });

  return review ? mapWooReview(review) : null;
}

export async function getStorePaymentMethods(): Promise<StorePaymentMethod[]> {
  if (!canUseWooCommerce()) {
    return [{ id: "cod", title: "Pago a coordinar", description: "Confirmamos el pago por WhatsApp.", enabled: true }];
  }

  const data = await fetchWoo<WooPaymentGateway[]>(
    "payment_gateways",
    {},
    CACHE_SECONDS.checkout,
    [CACHE_TAGS.checkout]
  );

  return (data ?? [])
    .filter((method) => method.enabled)
    .map((method) => ({
      id: method.id,
      title: cleanText(method.title) || method.id,
      description: cleanText(method.description),
      instructions: cleanText(method.settings?.instructions?.value || method.settings?.account_details?.value),
      enabled: Boolean(method.enabled),
    }));
}

export async function getStoreManualPaymentDetails(): Promise<StoreManualPaymentDetails | undefined> {
  const details = await fetchWordPressJson<WooManualPaymentDetails>(
    "wp-json/minifimy/v1/manual-payment",
    CACHE_SECONDS.checkout,
    [CACHE_TAGS.checkout]
  );

  if (!details) return undefined;

  const normalized = {
    alias: cleanText(details.alias),
    cbu: cleanText(details.cbu),
    holder: cleanText(details.holder),
    bank: cleanText(details.bank),
    accountType: cleanText(details.account_type),
    whatsapp: cleanText(details.whatsapp),
    note: cleanText(details.note),
  };

  return Object.values(normalized).some(Boolean) ? normalized : undefined;
}

export async function getStoreShippingMethods(): Promise<StoreShippingMethod[]> {
  if (!canUseWooCommerce()) {
    return [{ id: "fallback:flat_rate", methodId: "flat_rate", title: "Envío a coordinar", description: "A coordinar", total: 0 }];
  }

  const zones = await fetchWoo<WooShippingZone[]>(
    "shipping/zones",
    {},
    CACHE_SECONDS.checkout,
    [CACHE_TAGS.checkout]
  );

  const methodsByZone = await Promise.all(
    (zones ?? []).map(async (zone) => {
      const methods = await fetchWoo<WooShippingZoneMethod[]>(
        `shipping/zones/${zone.id}/methods`,
        {},
        CACHE_SECONDS.checkout,
        [CACHE_TAGS.checkout]
      );

      return (methods ?? [])
        .filter((method) => method.enabled)
        .map((method) => ({
          id: `${zone.id}:${method.id}:${method.instance_id ?? "default"}`,
          methodId: method.id,
          title: cleanText(method.title || method.method_title) || "Envio",
          description: cleanText(zone.name),
          total: getSettingNumber(method.settings?.cost?.value),
          zoneId: zone.id,
          instanceId: method.instance_id,
        }));
    })
  );

  return methodsByZone.flat();
}

export async function getStoreOrderForPayment(orderId: string, orderKey?: string) {
  const order = await fetchWoo<WooOrderPaymentDetails>(
    `orders/${orderId}`,
    {},
    0,
    [CACHE_TAGS.checkout]
  );

  if (!order) return null;
  if (orderKey && order.order_key && order.order_key !== orderKey) return null;

  const [paymentMethods, manualPayment] = await Promise.all([
    getStorePaymentMethods(),
    getStoreManualPaymentDetails(),
  ]);
  const selectedPaymentMethod = paymentMethods.find((method) => method.id === order.payment_method);
  const isManualPayment = ["bacs", "cod", "cheque"].includes(order.payment_method ?? "");

  return {
    ...mapWooOrderSummary(order),
    orderKey: order.order_key,
    datePaid: order.date_paid,
    paymentMethod: order.payment_method ?? "",
    paymentMethodTitle: cleanText(order.payment_method_title) || order.payment_method || "Pago pendiente",
    paymentInstructions: selectedPaymentMethod?.instructions || selectedPaymentMethod?.description,
    paymentUrl: getSafePaymentUrl(order.payment_url ?? order.checkout_payment_url),
    manualPayment: isManualPayment ? manualPayment : undefined,
    customerEmail: order.billing?.email,
    customerPhone: order.billing?.phone,
    items: (order.line_items ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      variationId: item.variation_id,
      name: item.name ?? "Producto",
      quantity: item.quantity ?? 1,
      total: item.total ?? "0",
    })),
    shippingLines: (order.shipping_lines ?? []).map((line) => ({
      id: line.id,
      title: cleanText(line.method_title) || "Envío",
      total: line.total ?? "0",
    })),
  } satisfies StoreOrderPaymentDetails;
}

export async function createStoreOrder(input: CreateStoreOrderInput) {
  const [paymentMethods, shippingMethods] = await Promise.all([
    getStorePaymentMethods(),
    getStoreShippingMethods(),
  ]);
  const paymentMethod = paymentMethods.find((method) => method.id === input.paymentMethodId);
  const shippingMethod = shippingMethods.find((method) => method.id === input.shippingMethodId);

  if (!paymentMethod || !shippingMethod) return null;

  const order = await postWoo<WooOrder>("orders", {
    payment_method: paymentMethod.id,
    payment_method_title: paymentMethod.title,
    set_paid: false,
    status: "pending",
    customer_note: input.customer.notes,
    billing: {
      first_name: input.customer.name,
      email: input.customer.email,
      phone: input.customer.phone,
      address_1: input.customer.address,
      city: input.customer.city,
      postcode: input.customer.postalCode,
      country: "AR",
    },
    shipping: {
      first_name: input.customer.name,
      address_1: input.customer.address,
      city: input.customer.city,
      postcode: input.customer.postalCode,
      country: "AR",
    },
    line_items: input.items.map((item) => ({
      product_id: Number(item.productId),
      ...(item.selection?.variationId ? { variation_id: Number(item.selection.variationId) } : {}),
      quantity: item.quantity,
      meta_data: [
        ...(item.selection?.size ? [{ key: "Talle", value: item.selection.size }] : []),
        ...(item.selection?.color ? [{ key: "Color", value: item.selection.color }] : []),
        ...(item.selection?.model ? [{ key: "Modelo", value: item.selection.model }] : []),
      ],
    })),
    shipping_lines: [
      {
        method_id: shippingMethod.methodId,
        method_title: shippingMethod.title,
        total: String(shippingMethod.total),
      },
    ],
  });

  if (!order) return null;

  return {
    id: order.id,
    orderKey: order.order_key,
    paymentUrl: getSafePaymentUrl(order.payment_url ?? order.checkout_payment_url),
  };
}

/** Lightweight published product URLs for the search sitemap. */
export async function getStoreProductSitemapSlugs(): Promise<string[]> {
  if (!canUseWooCommerce()) return [];

  const slugs: string[] = [];
  for (let page = 1; ; page++) {
    const response = await fetchWooResponse(
      "products",
      { per_page: 100, page, status: "publish", _fields: "slug" },
      CACHE_SECONDS.products,
      [CACHE_TAGS.products],
    );
    if (!response) break;

    const products = (await response.json().catch(() => [])) as Array<{ slug?: string }>;
    slugs.push(...products.map((product) => product.slug).filter((slug): slug is string => Boolean(slug)));

    const totalPages = Number(response.headers.get("x-wp-totalpages") ?? 1);
    if (page >= totalPages || products.length < 100) break;
  }

  return Array.from(new Set(slugs));
}

export async function getStoreProductsForMetaFeed(phase: "regular" | "black-friday" | "after-black-friday") {
  const products = [];
  const pageSize = 100;
  for (let page = 1; ; page++) {
    const response = await fetchWooResponse("products", {
      status: "publish",
      orderby: "id",
      order: "asc",
      per_page: pageSize,
      page,
      minifimy_feed_phase: phase,
      _fields: "id,name,slug,description,short_description,price,regular_price,minifimy_prices,stock_quantity,stock_status,catalog_visibility,brands,images,type",
    }, 300, [CACHE_TAGS.products]);
    if (!response) throw new Error("WooCommerce no devolvió el catálogo de Meta.");

    const batch = (await response.json()) as WooProduct[];
    if (!Array.isArray(batch)) throw new Error("WooCommerce devolvió un catálogo inválido.");

    const publicProducts = batch.filter((product) =>
      product.catalog_visibility !== "hidden" && ["simple", "variable"].includes(product.type ?? ""),
    );
    const summaries = await getCatalogPriceSummaries(publicProducts.map(({ id }) => String(id)), phase);
    const summariesById = new Map(summaries.map((summary) => [summary.id, summary]));
    if (!summaries.length && publicProducts.some((product) => getMiniFimyPrices(product).base <= 1)) {
      throw new Error("WooCommerce no devolvió los precios del catálogo de Meta.");
    }

    for (const product of publicProducts) {
      const listing = mergeCatalogPriceSummary(mapWooProduct(product), summariesById.get(product.id));
      const listPrice = listing.prices?.list ?? 0;
      const inStock = listing.stockStatus === "instock" && (product.stock_quantity == null || product.stock_quantity > 0);
      products.push({
        id: String(product.id),
        title: cleanText(product.name),
        description: cleanText(product.short_description) || cleanText(product.description),
        slug: product.slug,
        image: product.images?.map(({ src }) => getSafeImage(src)).find(Boolean),
        price: listPrice > 1 ? listPrice : listing.price,
        discountPrice: listing.prices?.discount,
        inStock,
        stock: inStock ? product.stock_quantity ?? undefined : 0,
        brand: cleanText(product.brands?.[0]?.name) || "MiniFimy",
      });
    }

    const pages = Number(response.headers.get("x-wp-totalpages"));
    if (pages > 0 ? page >= pages : batch.length < pageSize) return products;
  }
}
