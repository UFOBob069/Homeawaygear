// ============================================================
// Matching / ranking algorithm
//
// Goal: rank providers so the BEST SINGLE provider floats to
// the top — the one that covers the most requested categories
// with the fewest gaps.
//
// Coverage score (0–100):
//   base  = (coveredCategories / requestedCategories) * 80
//   bundle bonus = up to 10 pts if provider has items tagged
//                  with matching bundle tags across categories
//   variety bonus = up to 10 pts for having multiple items
//                   per covered category (depth of inventory)
// ============================================================

import { Category, Provider, ProviderItem, ProviderMatch } from "@/types";

export function rankProviders(
  providers: Provider[],
  items: ProviderItem[],
  requestedCategories: Category[],
): ProviderMatch[] {
  if (requestedCategories.length === 0) return [];

  // Group items by provider
  const itemsByProvider = new Map<string, ProviderItem[]>();
  for (const item of items) {
    const list = itemsByProvider.get(item.providerId) || [];
    list.push(item);
    itemsByProvider.set(item.providerId, list);
  }

  const matches: ProviderMatch[] = providers.map((provider) => {
    const providerItems = itemsByProvider.get(provider.id) || [];

    // Which requested categories does this provider cover?
    const providerCategorySet = new Set(provider.categories);
    const coveredCategories = requestedCategories.filter((c) =>
      providerCategorySet.has(c),
    );
    const missingCategories = requestedCategories.filter(
      (c) => !providerCategorySet.has(c),
    );

    // Base score: percentage of categories covered (0–80)
    const baseScore =
      (coveredCategories.length / requestedCategories.length) * 80;

    // Bundle bonus (0–10): do items share bundle tags across categories?
    const tagMap = new Map<string, Set<Category>>();
    for (const item of providerItems) {
      for (const tag of item.bundleTags) {
        const cats = tagMap.get(tag) || new Set();
        cats.add(item.category);
        tagMap.set(tag, cats);
      }
    }
    let maxTagSpread = 0;
    for (const cats of Array.from(tagMap.values())) {
      // Only count tags that span requested categories
      const relevantCount = [...cats].filter((c) =>
        requestedCategories.includes(c),
      ).length;
      maxTagSpread = Math.max(maxTagSpread, relevantCount);
    }
    const bundleBonus =
      requestedCategories.length > 0
        ? Math.min(10, (maxTagSpread / requestedCategories.length) * 10)
        : 0;

    // Variety bonus (0–10): average items per covered category
    const itemsPerCat = new Map<Category, number>();
    for (const item of providerItems) {
      if (coveredCategories.includes(item.category)) {
        itemsPerCat.set(
          item.category,
          (itemsPerCat.get(item.category) || 0) + 1,
        );
      }
    }
    const avgItems =
      coveredCategories.length > 0
        ? Array.from(itemsPerCat.values()).reduce((a, b) => a + b, 0) /
          coveredCategories.length
        : 0;
    // Cap at 3+ items per category for full bonus
    const varietyBonus = Math.min(10, (avgItems / 3) * 10);

    const coverageScore = Math.round(
      Math.min(100, baseScore + bundleBonus + varietyBonus),
    );

    return {
      provider,
      items: providerItems,
      coverageScore,
      coveredCategories,
      missingCategories,
      totalItems: providerItems.length,
    };
  });

  // Sort by coverage score descending
  matches.sort((a, b) => b.coverageScore - a.coverageScore);
  return matches;
}
