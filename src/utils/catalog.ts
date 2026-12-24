export type ApiSourcePreset = 'dummyjson' | 'fakestore' | 'custom';
export type ApiHeaderType = 'bearer' | 'x-api-key' | 'query';
export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc' | 'discount-desc';

export interface ApiConfig {
  preset: ApiSourcePreset;
  endpointUrl: string;
  apiKey: string;
  headerType: ApiHeaderType;
  useProxy?: boolean;
  useServerDefaultKey?: boolean;
}

export interface ProductReview {
  rating: number;
  comment: string;
  date: string;
  reviewerName: string;
}

export interface ProductDimensions {
  width: number;
  height: number;
  depth: number;
}

export interface Product {
  id: string;
  title: string;
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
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
  tags?: string[];
  weight?: number;
  dimensions?: ProductDimensions;
  warrantyInformation?: string;
  shippingInformation?: string;
  returnPolicy?: string;
  availabilityStatus?: string;
  reviews?: ProductReview[];
}

export interface ProductFilterOptions {
  category: string;
  search: string;
  sort: SortOption;
  minPrice?: number | null;
  maxPrice?: number | null;
  minRating?: number;
  inStockOnly?: boolean;
  brand?: string;
  onSaleOnly?: boolean;
}

export const CURATED_DUMMYJSON_CATEGORIES = [
  'furniture',
  'home-decoration',
  'kitchen-accessories',
  'mens-watches',
  'womens-watches',
  'sunglasses',
  'fragrances',
  'beauty',
] as const;

export const PRESET_ENDPOINTS: Record<Exclude<ApiSourcePreset, 'custom'>, string> = {
  dummyjson: 'https://dummyjson.com/products?limit=48',
  fakestore: 'https://fakestoreapi.com/products',
};

export const DEFAULT_API_CONFIG: ApiConfig = {
  preset: 'dummyjson',
  endpointUrl: PRESET_ENDPOINTS.dummyjson,
  apiKey: '',
  headerType: 'bearer',
  useProxy: false,
  useServerDefaultKey: false,
};

export function isSafeAssetUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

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

function extractReviews(raw: unknown): ProductReview[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const parsed = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((r) => ({
      rating: Math.min(5, Math.max(1, Math.round(asPositiveNumber(r.rating, 5)))),
      comment: asString(r.comment, 'Thoughtfully crafted and accurately described.').slice(0, 600),
      date: asString(r.date, ''),
      reviewerName: asString(r.reviewerName, 'Verified Buyer').slice(0, 80),
    }));
  return parsed.length > 0 ? parsed : undefined;
}

function extractDimensions(raw: unknown): ProductDimensions | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const d = raw as Record<string, unknown>;
  const width = asPositiveNumber(d.width, 0);
  const height = asPositiveNumber(d.height, 0);
  const depth = asPositiveNumber(d.depth, 0);
  if (width === 0 && height === 0 && depth === 0) return undefined;
  return { width, height, depth };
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
        ? item.images.filter((img): img is string => typeof img === 'string' && isSafeAssetUrl(img))
        : [];
      const candidateThumb = asString(item.thumbnail);
      const candidateImg = asString(item.image);
      const primaryImage =
        (isSafeAssetUrl(candidateThumb) ? candidateThumb : '') ||
        (isSafeAssetUrl(candidateImg) ? candidateImg : '') ||
        rawImages[0] ||
        '';

      const dedupedImages = Array.from(
        new Set([primaryImage, ...rawImages].filter((src) => src.length > 0))
      );

      const stockVal =
        typeof item.stock === 'number' && Number.isFinite(item.stock)
          ? Math.max(0, Math.round(item.stock))
          : undefined;

      const price = asPositiveNumber(item.price, 0);
      const discountRaw =
        typeof item.discountPercentage === 'number' && Number.isFinite(item.discountPercentage)
          ? Math.min(90, Math.max(0, Math.round(item.discountPercentage)))
          : 0;

      // Show original price only for meaningful discounts >= 5%
      const discountPercentage = discountRaw >= 5 ? discountRaw : undefined;
      const originalPrice =
        discountPercentage && price > 0
          ? Math.round((price / (1 - discountPercentage / 100)) * 100) / 100
          : undefined;

      const tags = Array.isArray(item.tags)
        ? item.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 6)
        : undefined;

      const weight =
        typeof item.weight === 'number' && Number.isFinite(item.weight) && item.weight > 0
          ? Math.round(item.weight * 100) / 100
          : undefined;

      return {
        id,
        title: asString(item.title, asString(item.name, `Catalog Object ${index + 1}`)).slice(0, 200),
        price,
        originalPrice,
        discountPercentage,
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
        tags,
        weight,
        dimensions: extractDimensions(item.dimensions),
        warrantyInformation: asString(item.warrantyInformation) || undefined,
        shippingInformation: asString(item.shippingInformation) || undefined,
        returnPolicy: asString(item.returnPolicy) || undefined,
        availabilityStatus: asString(item.availabilityStatus) || undefined,
        reviews: extractReviews(item.reviews),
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

export function getCategoryCounts(products: Product[]): Record<string, number> {
  const counts: Record<string, number> = { all: products.length };
  for (const product of products) {
    if (product.category) {
      counts[product.category] = (counts[product.category] ?? 0) + 1;
    }
  }
  return counts;
}

export function extractBrands(products: Product[]): string[] {
  const unique = new Set<string>();
  for (const product of products) {
    if (product.brand && product.brand.trim().length > 0) {
      unique.add(product.brand.trim());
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
  options: ProductFilterOptions
): Product[] {
  const normalizedCategory = options.category.toLowerCase().trim();
  const normalizedSearch = options.search.toLowerCase().trim();
  const minPrice =
    typeof options.minPrice === 'number' && Number.isFinite(options.minPrice)
      ? options.minPrice
      : null;
  const maxPrice =
    typeof options.maxPrice === 'number' && Number.isFinite(options.maxPrice)
      ? options.maxPrice
      : null;
  const minRating =
    typeof options.minRating === 'number' && Number.isFinite(options.minRating)
      ? options.minRating
      : 0;

  const filtered = products.filter((product) => {
    const matchesCategory =
      !normalizedCategory ||
      normalizedCategory === 'all' ||
      product.category.toLowerCase() === normalizedCategory;
    if (!matchesCategory) return false;

    if (minPrice !== null && product.price < minPrice) return false;
    if (maxPrice !== null && product.price > maxPrice) return false;
    if (minRating > 0 && product.rating.rate < minRating) return false;
    if (options.inStockOnly && product.stock !== undefined && product.stock <= 0) return false;
    if (options.onSaleOnly && !product.discountPercentage) return false;
    if (options.brand && options.brand !== 'all') {
      const targetBrand = options.brand.toLowerCase().trim();
      if ((product.brand ?? '').toLowerCase().trim() !== targetBrand) return false;
    }

    if (!normalizedSearch) return true;

    const haystack = [
      product.title,
      product.category,
      product.description,
      product.brand ?? '',
      product.sku ?? '',
      ...(product.tags ?? []),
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
  if (options.sort === 'discount-desc') {
    return [...filtered].sort(
      (a, b) => (b.discountPercentage ?? 0) - (a.discountPercentage ?? 0)
    );
  }
  return filtered;
}

export function getRelatedProducts(
  allProducts: Product[],
  current: Product,
  limit = 3
): Product[] {
  const others = allProducts.filter((p) => p.id !== current.id);
  const sameCategory = others.filter((p) => p.category === current.category);
  const differentCategory = others
    .filter((p) => p.category !== current.category)
    .sort((a, b) => Math.abs(a.price - current.price) - Math.abs(b.price - current.price));
  return [...sameCategory, ...differentCategory].slice(0, limit);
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
    originalPrice: 325.0,
    discountPercentage: 12,
    description:
      'Machined aluminum acoustic chambers paired with memory-foam lambskin ear cushions and balanced 40mm drivers for uncolored reference listening.',
    category: 'audio',
    image: '/src/assets/images/hero_atelier_collection_1795609435596.jpg',
    images: ['/src/assets/images/hero_atelier_collection_1795609435596.jpg'],
    rating: { rate: 4.9, count: 84 },
    brand: 'Velorie',
    stock: 14,
    sku: 'VEL-AUD-01',
    weight: 0.31,
    dimensions: { width: 18.5, height: 20.2, depth: 8.4 },
    warrantyInformation: '2-year limited hardware warranty',
    shippingInformation: 'Ships within 1 business day',
    returnPolicy: '30-day complimentary returns',
    availabilityStatus: 'In Stock',
    reviews: [
      {
        rating: 5,
        comment: 'Remarkably balanced tonal response and effortless all-day clamping pressure.',
        date: '2026-10-12',
        reviewerName: 'Marcus Chen',
      },
      {
        rating: 5,
        comment: 'The brushed aluminum finish feels heirloom-grade straight out of the box.',
        date: '2026-09-28',
        reviewerName: 'Hannah Brooks',
      },
    ],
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
    sku: 'VEL-LGT-02',
    weight: 2.4,
    dimensions: { width: 26, height: 41, depth: 26 },
    warrantyInformation: '3-year electrical warranty',
    shippingInformation: 'Protective studio crating included',
    returnPolicy: '30-day return window',
    availabilityStatus: 'Low Stock',
    reviews: [
      {
        rating: 5,
        comment: 'Casts a wonderfully calm evening glow across our walnut sideboard.',
        date: '2026-11-03',
        reviewerName: 'Clara Lindqvist',
      },
    ],
  },
  {
    id: 'demo-3',
    title: 'Walnut & Brass Workbench Set',
    price: 165.0,
    description:
      'Solid American walnut desk organizers paired with precision-milled solid brass hardware and natural linen folio wraps.',
    category: 'furniture',
    image: '/src/assets/images/story_craftsmanship_studio_1795609436837.jpg',
    images: ['/src/assets/images/story_craftsmanship_studio_1795609436837.jpg'],
    rating: { rate: 4.7, count: 63 },
    brand: 'Kanso Studio',
    stock: 22,
    sku: 'VEL-WRK-03',
    weight: 1.85,
    dimensions: { width: 32, height: 4.5, depth: 22 },
    warrantyInformation: 'Lifetime structural guarantee',
    shippingInformation: 'Ships within 2 business days',
    returnPolicy: '30-day return window',
    availabilityStatus: 'In Stock',
  },
];
