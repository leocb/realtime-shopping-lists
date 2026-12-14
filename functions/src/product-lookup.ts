export type ProductInfo = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  allergens: string[];
  ingredients: string | null;
  quantityLabel: string | null;
  nutrition: Record<string, number> | null;
};

export type LookupKeys = {
  barcodeReportKey?: string;
  goUpcKey?: string;
};

type Candidate = {
  product: ProductInfo;
  priority: number;
};

const OPEN_FACTS = [
  { baseUrl: 'https://world.openfoodfacts.org', priority: 0 },
  { baseUrl: 'https://world.openbeautyfacts.org', priority: 1 },
  { baseUrl: 'https://world.openproductsfacts.org', priority: 2 },
  { baseUrl: 'https://world.openpetfoodfacts.org', priority: 3 },
];

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function offProduct(barcode: string, data: Record<string, unknown>): ProductInfo | null {
  if (!data || Object.keys(data).length === 0) return null;
  const nutriments = (data.nutriments as Record<string, unknown> | undefined) ?? {};
  const number = (key: string): number | undefined => {
    const value = nutriments[key];
    return typeof value === 'number' ? value : undefined;
  };
  const nutrition = Object.fromEntries(
    Object.entries({
      energyKcal: number('energy-kcal_100g'),
      fat: number('fat_100g'),
      saturatedFat: number('saturated-fat_100g'),
      carbohydrates: number('carbohydrates_100g'),
      sugars: number('sugars_100g'),
      proteins: number('proteins_100g'),
      salt: number('salt_100g'),
    }).filter(([, value]) => value !== undefined),
  ) as Record<string, number>;
  const allergens = Array.isArray(data.allergens_tags)
    ? data.allergens_tags
        .filter((value): value is string => typeof value === 'string')
        .map((value) => value.split(':').pop() ?? value)
    : [];

  return {
    barcode,
    name:
      textOrNull(data.product_name) ??
      textOrNull(data.product_name_pt) ??
      textOrNull(data.product_name_en) ??
      barcode,
    brand: textOrNull(data.brands),
    imageUrl: textOrNull(data.image_front_url) ?? textOrNull(data.image_url),
    nutriScore: textOrNull(data.nutriscore_grade)?.toLowerCase() ?? null,
    novaGroup: typeof data.nova_group === 'number' ? data.nova_group : null,
    allergens,
    ingredients:
      textOrNull(data.ingredients_text) ??
      textOrNull(data.ingredients_text_pt) ??
      textOrNull(data.ingredients_text_en),
    quantityLabel: textOrNull(data.quantity),
    nutrition: Object.values(nutrition).some((value) => value !== undefined) ? nutrition : null,
  };
}

async function lookupOpenFacts(
  baseUrl: string,
  barcode: string,
  locale: string,
): Promise<ProductInfo | null> {
  const fields = [
    'product_name',
    'product_name_pt',
    'product_name_en',
    'brands',
    'image_front_url',
    'image_url',
    'nutriscore_grade',
    'nova_group',
    'allergens_tags',
    'ingredients_text',
    'ingredients_text_pt',
    'ingredients_text_en',
    'quantity',
    'nutriments',
  ].join(',');
  const url = `${baseUrl}/api/v2/product/${barcode}.json?lc=${encodeURIComponent(locale)}&fields=${fields}`;
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ShoppingLists/0.1 (listas.leobottaro.com)' },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { product?: Record<string, unknown> };
    return body.product ? offProduct(barcode, body.product) : null;
  } catch {
    return null;
  }
}

async function lookupBarcodeReport(barcode: string, apiKey: string): Promise<ProductInfo | null> {
  try {
    const response = await fetch(
      `https://barcodereport.com/api/search_barcode?barcode=${encodeURIComponent(barcode)}`,
      { headers: { Authorization: `Bearer ${apiKey}` } },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as Record<string, unknown>;
    const title = textOrNull(body.title) ?? textOrNull(body.name);
    if (!title) return null;
    const image = textOrNull(body.image) ?? textOrNull(body.image_url);
    return {
      barcode,
      name: title,
      brand: textOrNull(body.brand),
      imageUrl: image,
      nutriScore: null,
      novaGroup: null,
      allergens: [],
      ingredients: null,
      quantityLabel: textOrNull(body.quantity),
      nutrition: null,
    };
  } catch {
    return null;
  }
}

async function lookupGoUpc(barcode: string, apiKey: string): Promise<ProductInfo | null> {
  try {
    const response = await fetch(`https://go-upc.com/api/v1/code/${encodeURIComponent(barcode)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { product?: Record<string, unknown> };
    const product = body.product;
    if (!product) return null;
    const name = textOrNull(product.name);
    if (!name) return null;
    const ingredients = product.ingredients as Record<string, unknown> | undefined;
    return {
      barcode,
      name,
      brand: textOrNull(product.brand),
      imageUrl: textOrNull(product.imageUrl),
      nutriScore: null,
      novaGroup: null,
      allergens: [],
      ingredients: textOrNull(ingredients?.text),
      quantityLabel: null,
      nutrition: null,
    };
  } catch {
    return null;
  }
}

function completeness(product: ProductInfo): number {
  return [
    product.brand,
    product.imageUrl,
    product.nutriScore,
    product.novaGroup,
    product.allergens.length > 0 ? product.allergens : null,
    product.ingredients,
    product.quantityLabel,
    product.nutrition && Object.keys(product.nutrition).length > 0 ? product.nutrition : null,
  ].filter(Boolean).length;
}

function mostComplete(candidates: Candidate[]): ProductInfo | null {
  let best: Candidate | null = null;
  let bestScore = -1;
  for (const candidate of candidates) {
    const score = completeness(candidate.product);
    if (
      score > bestScore ||
      (score === bestScore && best !== null && candidate.priority < best.priority)
    ) {
      best = candidate;
      bestScore = score;
    }
  }
  return best?.product ?? null;
}

async function settledCandidates(
  lookups: Array<Promise<{ product: ProductInfo | null; priority: number }>>,
): Promise<Candidate[]> {
  const results = await Promise.allSettled(lookups);
  return results
    .filter(
      (result): result is PromiseFulfilledResult<{ product: ProductInfo; priority: number }> =>
        result.status === 'fulfilled' && result.value.product !== null,
    )
    .map((result) => ({
      product: result.value.product,
      priority: result.value.priority,
    }));
}

export async function lookupProduct(
  barcode: string,
  locale: string,
  keys: LookupKeys = {},
): Promise<ProductInfo | null> {
  const openProducts = await settledCandidates(
    OPEN_FACTS.map(async (provider) => ({
      product: await lookupOpenFacts(provider.baseUrl, barcode, locale),
      priority: provider.priority,
    })),
  );
  const openProduct = mostComplete(openProducts);
  if (openProduct) return openProduct;

  const fallbacks: Array<Promise<{ product: ProductInfo | null; priority: number }>> = [];
  if (keys.goUpcKey) {
    fallbacks.push(
      lookupGoUpc(barcode, keys.goUpcKey).then((product) => ({ product, priority: 0 })),
    );
  }
  if (keys.barcodeReportKey) {
    fallbacks.push(
      lookupBarcodeReport(barcode, keys.barcodeReportKey).then((product) => ({
        product,
        priority: 1,
      })),
    );
  }
  if (fallbacks.length === 0) return null;

  return mostComplete(await settledCandidates(fallbacks));
}
