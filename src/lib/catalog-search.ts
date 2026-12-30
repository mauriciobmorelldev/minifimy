import type { Product } from "@/models/product";

function words(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? [];
}

function searchTerms(value: string) {
  return words(value).map((word) => {
    if (/^(bodys|bodies)$/.test(word)) return "body";
    if (/[^aeiou]es$/.test(word) && word.length > 4) return word.slice(0, -2);
    if (/[aeiou]s$/.test(word) && word.length > 3) return word.slice(0, -1);
    return word;
  });
}

export function getCatalogSearchRank(product: Product, query: string) {
  const terms = searchTerms(query);
  if (!terms.length) return query.trim() ? 0 : 1;

  const title = searchTerms(`${product.name} ${product.slug}`);
  const categories = (product.categorySlugs ?? [product.category]).map(searchTerms);
  const contains = (tokens: string[]) =>
    terms.every((term) => tokens.some((token) => token === term || (term.length >= 3 && token.startsWith(term))));

  if (terms.every((term) => title.includes(term))) return title[0] === terms[0] ? 4 : 3;
  if (contains(title)) return 2;
  return categories.some((category) => contains(category)) ? 1 : 0;
}
