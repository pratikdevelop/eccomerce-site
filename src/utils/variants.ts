import { Product } from './catalog';

export interface ProductColorOption {
  id: string;
  label: string;
  hex: string;
  priceDelta: number;
}

export interface ProductSizeOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface ProductVariantOptions {
  colorLabel: string;
  colors: ProductColorOption[];
  sizeLabel: string;
  sizes: ProductSizeOption[];
}

export function getProductVariants(product: Product): ProductVariantOptions {
  const cat = product.category.toLowerCase();

  if (cat.includes('furniture')) {
    return {
      colorLabel: 'Finish',
      colors: [
        { id: 'natural-oak', label: 'Natural Oak', hex: '#C8A97E', priceDelta: 0 },
        { id: 'smoked-walnut', label: 'Smoked Walnut', hex: '#5C4033', priceDelta: 45 },
        { id: 'matte-ebony', label: 'Matte Ebony', hex: '#262422', priceDelta: 30 },
      ],
      sizeLabel: 'Configuration',
      sizes: [
        { id: 'standard', label: 'Standard', priceDelta: 0 },
        { id: 'wide', label: 'Extended (+15%)', priceDelta: Math.round(product.price * 0.15) },
      ],
    };
  }

  if (cat.includes('watch')) {
    return {
      colorLabel: 'Strap & Case',
      colors: [
        { id: 'brushed-steel', label: 'Brushed Steel', hex: '#9CA3AF', priceDelta: 0 },
        { id: 'warm-champagne', label: 'Warm Champagne', hex: '#C6A664', priceDelta: 25 },
        { id: 'obsidian', label: 'Obsidian Leather', hex: '#1F1E1C', priceDelta: 15 },
      ],
      sizeLabel: 'Case Size',
      sizes: [
        { id: '38mm', label: '38 mm', priceDelta: 0 },
        { id: '42mm', label: '42 mm', priceDelta: 20 },
      ],
    };
  }

  if (cat.includes('fragrance') || cat.includes('beauty')) {
    return {
      colorLabel: 'Edition',
      colors: [
        { id: 'classic', label: 'Signature', hex: '#D8CFC2', priceDelta: 0 },
        { id: 'reserve', label: 'Atelier Reserve', hex: '#8A653E', priceDelta: 18 },
      ],
      sizeLabel: 'Volume',
      sizes: [
        { id: '50ml', label: '50 ml', priceDelta: 0 },
        { id: '100ml', label: '100 ml', priceDelta: Math.round(product.price * 0.45) },
      ],
    };
  }

  if (cat.includes('sunglass')) {
    return {
      colorLabel: 'Frame',
      colors: [
        { id: 'tortoise', label: 'Tortoise', hex: '#6B4423', priceDelta: 0 },
        { id: 'jet', label: 'Jet Acetate', hex: '#18181B', priceDelta: 0 },
        { id: 'amber', label: 'Warm Amber', hex: '#B45309', priceDelta: 12 },
      ],
      sizeLabel: 'Fit',
      sizes: [
        { id: 'medium', label: 'Medium (52 mm)', priceDelta: 0 },
        { id: 'wide', label: 'Wide (55 mm)', priceDelta: 0 },
      ],
    };
  }

  if (cat.includes('kitchen') || cat.includes('home-decoration')) {
    return {
      colorLabel: 'Tone',
      colors: [
        { id: 'sandstone', label: 'Sandstone', hex: '#DDD6C7', priceDelta: 0 },
        { id: 'terracotta', label: 'Terracotta', hex: '#A85C3A', priceDelta: 8 },
        { id: 'charcoal', label: 'Charcoal', hex: '#31302E', priceDelta: 5 },
      ],
      sizeLabel: 'Size',
      sizes: [
        { id: 'small', label: 'Small', priceDelta: 0 },
        { id: 'large', label: 'Large', priceDelta: Math.max(10, Math.round(product.price * 0.2)) },
      ],
    };
  }

  return {
    colorLabel: 'Colorway',
    colors: [
      { id: 'alabaster', label: 'Alabaster', hex: '#EAE6DF', priceDelta: 0 },
      { id: 'umber', label: 'Umber', hex: '#6E513A', priceDelta: 0 },
      { id: 'graphite', label: 'Graphite', hex: '#2B2B29', priceDelta: 10 },
    ],
    sizeLabel: 'Size',
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0 },
      { id: 'plus', label: 'Studio Set', priceDelta: Math.max(12, Math.round(product.price * 0.25)) },
    ],
  };
}

export function formatVariantLabel(
  color?: ProductColorOption | null,
  size?: ProductSizeOption | null
): string {
  const parts = [color?.label, size?.label].filter(Boolean);
  return parts.join(' / ');
}
