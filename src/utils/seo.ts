import { Product } from './catalog';

export const SITE_NAME = 'Velorie';
export const SITE_URL = 'https://velorie-alpha.vercel.app';
export const DEFAULT_TITLE = 'Velorie — Home, Beauty, Watches & Everyday Essentials';
export const DEFAULT_DESCRIPTION =
  'Shop Velorie for beauty, fragrances, furniture, home decor, kitchen tools, watches, and sunglasses. Simple browsing, clear variants, and easy checkout.';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-velorie.jpg`;

function setMetaTag(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  ogType?: 'website' | 'product';
  image?: string;
}

export function applyPageMeta(meta: PageMetaInput) {
  const safePath = meta.path.startsWith('/') ? meta.path : `/${meta.path}`;
  const canonicalUrl = safePath === '/' ? `${SITE_URL}/` : `${SITE_URL}${safePath}`;
  const imageUrl = meta.image?.startsWith('http') ? meta.image : DEFAULT_OG_IMAGE;

  document.title = meta.title;
  setCanonical(canonicalUrl);
  setMetaTag('meta[name="description"]', 'name', 'description', meta.description);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', meta.ogType ?? 'website');
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', meta.description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', imageUrl);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);
}

export function buildProductJsonLd(product: Product, unitPrice: number): Record<string, unknown> {
  const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.id)}`;
  const rawImages = (product.images.length > 0 ? product.images : [product.image]).filter((img) =>
    /^https?:\/\//.test(img)
  );
  const availability =
    product.stock !== undefined && product.stock <= 0
      ? 'https://schema.org/OutOfStock'
      : 'https://schema.org/InStock';

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    url: productUrl,
    sku: product.sku || product.id,
    category: product.category,
    brand: {
      '@type': 'Brand',
      name: product.brand || SITE_NAME,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'USD',
      price: Number(unitPrice.toFixed(2)),
      availability,
    },
  };

  if (rawImages.length > 0) {
    schema.image = rawImages;
  }

  if (product.rating.count > 0 && product.rating.rate > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(product.rating.rate.toFixed(1)),
      reviewCount: product.rating.count,
    };
  }

  return schema;
}
