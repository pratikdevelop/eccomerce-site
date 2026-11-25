export type ApiSourcePreset = 'dummyjson' | 'fakestore' | 'custom';
export type ApiHeaderType = 'bearer' | 'x-api-key' | 'query';
export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc';

export interface ApiConfig {
  preset: ApiSourcePreset;
  endpointUrl: string;
  apiKey: string;
  headerType: ApiHeaderType;
}

export interface Product {
  id: string;
  title: string;
  price: number;
  description: string;
  category: string;
  image: string;
  images: string[];
  rating: {
    rate: number;
    count: number;
  };
  brand?: string;
  stock?: number;
  sku?: string;
}

export const PRESET_ENDPOINTS: Record<Exclude<ApiSourcePreset, 'custom'>, string> = {
  dummyjson: 'https://dummyjson.com/products?limit=24',
  fakestore: 'https://fakestoreapi.com/products',
};

export const DEFAULT_API_CONFIG: ApiConfig = {
  preset: 'dummyjson',
  endpointUrl: PRESET_ENDPOINTS.dummyjson,
  apiKey: '',
  headerType: 'bearer',
};

export function validateEndpointUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return 'Please enter a REST API endpoint URL.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'Endpoint URL must start with https:// or http://.';
    }
    return null;
  } catch {
    return 'Please enter a valid URL (for example, https://dummyjson.com/products).';
  }
}

export function buildRequestTarget(config: ApiConfig): {
  url: string;
  headers: Record<string, string>;
} {
  const validationError = validateEndpointUrl(config.endpointUrl);
  if (validationError) {
    throw new Error(validationError);
  }

  const parsedUrl = new URL(config.endpointUrl.trim());
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  const trimmedKey = config.apiKey.trim();
  if (trimmedKey) {
    if (config.headerType === 'bearer') {
      headers.Authorization = `Bearer ${trimmedKey}`;
    } else if (config.headerType === 'x-api-key') {
      headers['X-API-Key'] = trimmedKey;
    } else if (config.headerType === 'query') {
      parsedUrl.searchParams.set('apiKey', trimmedKey);
    }
  }

  return {
    url: parsedUrl.toString(),
    headers,
  };
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function asPositiveNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.round(num * 100) / 100;
}

function extractRating(raw: Record<string, unknown>): { rate: number; count: number } {
  if (raw.rating && typeof raw.rating === 'object' && !Array.isArray(raw.rating)) {
    const r = raw.rating as Record<string, unknown>;
    return {
      rate: Math.min(5, Math.max(0, asPositiveNumber(r.rate, 4.5))),
      count: Math.max(0, Math.round(asPositiveNumber(r.count, 12))),
    };
  }
  if (typeof raw.rating === 'number') {
    const reviewsCount = Array.isArray(raw.reviews) ? raw.reviews.length : 24;
    return {
      rate: Math.min(5, Math.max(0, asPositiveNumber(raw.rating, 4.5))),
      count: reviewsCount,
    };
  }
  return { rate: 4.6, count: 18 };
}

export function normalizeProductsResponse(payload: unknown): Product[] {
  let rawItems: unknown[] | null = null;

  if (Array.isArray(payload)) {
    rawItems = payload;
  } else if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.products)) {
      rawItems = record.products;
    } else if (Array.isArray(record.data)) {
      rawItems = record.data;
    } else if (Array.isArray(record.items)) {
      rawItems = record.items;
    } else if (Array.isArray(record.results)) {
      rawItems = record.results;
    }
  }

  if (!rawItems) {
    throw new Error(
      'Unexpected API response format. Expected a JSON array or an object containing a "products", "data", or "items" array.'
    );
  }

  return rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, index) => {
      const idSource = item.id ?? item._id ?? item.sku ?? index + 1;
      const id = String(idSource).replace(/[^a-zA-Z0-9_-]/g, '-') || `item-${index + 1}`;

      const rawImages = Array.isArray(item.images)
        ? item.images.filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
        : [];
      const primaryImage =
        asString(item.thumbnail) || asString(item.image) || rawImages[0] || '';

      const dedupedImages = Array.from(
        new Set([primaryImage, ...rawImages].filter((src) => src.length > 0))
      );

      const stockVal =
        typeof item.stock === 'number' && Number.isFinite(item.stock)
          ? Math.max(0, Math.round(item.stock))
          : undefined;

      return {
        id,
        title: asString(item.title, asString(item.name, `Catalog Object ${index + 1}`)).slice(0, 200),
        price: asPositiveNumber(item.price, 0),
        description: asString(
          item.description,
          asString(item.summary, 'Precision-crafted studio object selected for everyday living.')
        ),
        category: asString(item.category, 'general').toLowerCase().slice(0, 80),
        image: primaryImage,
        images: dedupedImages,
        rating: extractRating(item),
        brand: asString(item.brand) || undefined,
        stock: stockVal,
        sku: asString(item.sku) || undefined,
      };
    });
}

export function extractCategories(products: Product[]): string[] {
  const unique = new Set<string>();
  for (const product of products) {
    if (product.category) {
      unique.add(product.category);
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export function formatCategoryLabel(slug: string): string {
  if (slug === 'all') {
    return 'All Objects';
  }
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function filterAndSortProducts(
  products: Product[],
  options: { category: string; search: string; sort: SortOption }
): Product[] {
  const normalizedCategory = options.category.toLowerCase().trim();
  const normalizedSearch = options.search.toLowerCase().trim();

  const filtered = products.filter((product) => {
    const matchesCategory =
      !normalizedCategory ||
      normalizedCategory === 'all' ||
      product.category.toLowerCase() === normalizedCategory;

    if (!matchesCategory) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    const haystack = [
      product.title,
      product.category,
      product.description,
      product.brand ?? '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedSearch);
  });

  if (options.sort === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price);
  }
  if (options.sort === 'price-desc') {
    return [...filtered].sort((a, b) => b.price - a.price);
  }
  if (options.sort === 'rating-desc') {
    return [...filtered].sort((a, b) => b.rating.rate - a.rating.rate);
  }
  return filtered;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export const DEMO_FALLBACK_PRODUCTS: Product[] = [
  {
    id: 'demo-1',
    title: 'Anodized Studio Wireless Headphones',
    price: 285.0,
    description:
      'Machined aluminum acoustic chambers paired with memory-foam lambskin ear cushions and balanced 40mm drivers for uncolored reference listening.',
    category: 'audio',
    image: '/src/assets/images/hero_atelier_collection_1795609435596.jpg',
    images: ['/src/assets/images/hero_atelier_collection_1795609435596.jpg'],
    rating: { rate: 4.9, count: 84 },
    brand: 'Vespera Sound',
    stock: 14,
    sku: 'VSP-AUD-01',
  },
  {
    id: 'demo-2',
    title: 'Travertine & Linen Table Lamp',
    price: 210.0,
    description:
      'Wheel-thrown stoneware base with raw Belgian linen shade and solid brushed brass rotary dimmer switch.',
    category: 'lighting',
    image: '/src/assets/images/fallback_product_studio_1795609437151.jpg',
    images: ['/src/assets/images/fallback_product_studio_1795609437151.jpg'],
    rating: { rate: 4.8, count: 47 },
    brand: 'Atelier Nord',
    stock: 9,
    sku: 'VSP-LGT-02',
  },
  {
    id: 'demo-3',
    title: 'Walnut & Brass Workbench Set',
    price: 165.0,
    description:
      'Solid American walnut desk organizers paired with precision-milled solid brass hardware and natural linen folio wraps.',
    category: 'workspace',
    image: '/src/assets/images/story_craftsmanship_studio_1795609436837.jpg',
    images: ['/src/assets/images/story_craftsmanship_studio_1795609436837.jpg'],
    rating: { rate: 4.7, count: 63 },
    brand: 'Kanso Studio',
    stock: 22,
    sku: 'VSP-WRK-03',
  },
];
