import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Heart, Plus, Star } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { formatCategoryLabel, Product } from '../utils/catalog';
import { formatVariantLabel, getProductVariants } from '../utils/variants';
import { ResilientImage } from './ResilientImage';

export interface ProductCardProps {
  product: Product;
  variant?: 'grid' | 'list';
  isWishlisted: boolean;
  isCompared?: boolean;
  onToggleWishlist: (product: Product) => void;
  onToggleCompare?: (product: Product) => void;
  onInspectProduct: (product: Product) => void;
  onAddToBag: (
    product: Product,
    quantity: number,
    variantLabel?: string,
    unitPrice?: number
  ) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  variant = 'grid',
  isWishlisted,
  isCompared = false,
  onToggleWishlist,
  onToggleCompare,
  onInspectProduct,
  onAddToBag,
}) => {
  const { formatPrice } = useCurrency();
  const variants = useMemo(() => getProductVariants(product), [product]);
  const [selectedColorId, setSelectedColorId] = useState<string>(variants.colors[0]?.id ?? '');
  const [selectedSizeId, setSelectedSizeId] = useState<string>(variants.sizes[0]?.id ?? '');
  const [justAdded, setJustAdded] = useState(false);

  const selectedColor =
    variants.colors.find((c) => c.id === selectedColorId) ?? variants.colors[0] ?? null;
  const selectedSize =
    variants.sizes.find((s) => s.id === selectedSizeId) ?? variants.sizes[0] ?? null;

  const variantDelta = (selectedColor?.priceDelta ?? 0) + (selectedSize?.priceDelta ?? 0);
  const unitPrice = Math.max(0, Math.round((product.price + variantDelta) * 100) / 100);
  const displayOriginalPrice =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round((product.originalPrice + variantDelta) * 100) / 100
      : null;
  const variantLabel = formatVariantLabel(selectedColor, selectedSize);
  const isOutOfStock = product.stock !== undefined && product.stock <= 0;

  const handleQuickAdd = () => {
    if (isOutOfStock) return;
    onAddToBag(product, 1, variantLabel || undefined, unitPrice);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  if (variant === 'list') {
    return (
      <article className="group bg-white border border-[#E6E2D8] rounded-xl overflow-hidden flex flex-col sm:flex-row transition-shadow hover:shadow-md">
        <button
          type="button"
          onClick={() => onInspectProduct(product)}
          aria-label={`Inspect ${product.title}`}
          className="sm:w-52 aspect-[4/3] sm:aspect-auto bg-[#F2EFE9] overflow-hidden shrink-0 cursor-pointer"
        >
          <ResilientImage
            src={product.image}
            alt={product.title}
            fallbackTitle={product.title}
            fit="contain"
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <div className="flex-1 p-5 flex flex-col justify-between gap-4 min-w-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-[#57534E] mb-1.5">
              <span>{formatCategoryLabel(product.category)}</span>
              {product.brand && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.brand}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3 h-3 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
                <span className="font-mono-tabular">{product.rating.rate.toFixed(1)}</span>
              </span>
              {product.discountPercentage && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#B45309] font-medium">
                    -{product.discountPercentage}%
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onInspectProduct(product)}
              className="text-left cursor-pointer hover:underline underline-offset-4"
            >
              <h3 className="font-sans text-lg font-semibold text-[#141413]">
                {product.title}
              </h3>
            </button>
            <p className="text-sm text-[#57534E] leading-relaxed line-clamp-2 mt-1.5">
              {product.description}
            </p>

            {/* Inline Variants (Color & Size) */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3.5">
              {variants.colors.length > 0 && (
                <div className="flex items-center gap-1.5" role="group" aria-label={`Select ${variants.colorLabel}`}>
                  <span className="text-[11px] text-[#57534E] mr-0.5">{variants.colorLabel}:</span>
                  {variants.colors.map((opt) => {
                    const active = selectedColor?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={`${opt.label}${opt.priceDelta > 0 ? ` (+${formatPrice(opt.priceDelta)})` : ''}`}
                        aria-label={`${variants.colorLabel}: ${opt.label}`}
                        aria-pressed={active}
                        onClick={() => setSelectedColorId(opt.id)}
                        className={`w-5 h-5 rounded-full border transition-all cursor-pointer flex items-center justify-center ${
                          active
                            ? 'border-[#141413] ring-1 ring-[#141413] ring-offset-1 scale-105'
                            : 'border-[#141413]/20 hover:border-[#141413]/60'
                        }`}
                        style={{ backgroundColor: opt.hex }}
                      />
                    );
                  })}
                </div>
              )}

              {variants.sizes.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap" role="group" aria-label={`Select ${variants.sizeLabel}`}>
                  <span className="text-[11px] text-[#57534E] mr-0.5">{variants.sizeLabel}:</span>
                  {variants.sizes.map((opt) => {
                    const active = selectedSize?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedSizeId(opt.id)}
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:border-[#141413]/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E6E2D8]">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono-tabular text-base font-semibold text-[#141413]">
                {formatPrice(unitPrice)}
              </span>
              {displayOriginalPrice && (
                <span className="font-mono-tabular text-xs text-[#57534E] line-through">
                  {formatPrice(displayOriginalPrice)}
                </span>
              )}
              <span className="text-xs text-[#57534E]">
                {isOutOfStock
                  ? 'Out of stock'
                  : product.stock !== undefined
                    ? `${product.stock} in stock`
                    : 'In stock'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {onToggleCompare && (
                <button
                  type="button"
                  onClick={() => onToggleCompare(product)}
                  aria-pressed={isCompared}
                  aria-label={
                    isCompared
                      ? `Remove ${product.title} from comparison`
                      : `Compare ${product.title}`
                  }
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    isCompared
                      ? 'bg-[#141413] border-[#141413] text-white'
                      : 'bg-[#FAF9F6] border-[#E6E2D8] text-[#57534E] hover:text-[#141413]'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleWishlist(product)}
                aria-pressed={isWishlisted}
                aria-label={
                  isWishlisted
                    ? `Remove ${product.title} from saved items`
                    : `Save ${product.title} to wishlist`
                }
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'bg-white border-[#B45309] text-[#B45309]'
                    : 'bg-[#FAF9F6] border-[#E6E2D8] text-[#57534E] hover:text-[#141413]'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${isWishlisted ? 'fill-[#B45309]' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleQuickAdd}
                aria-label={`Add ${product.title}${variantLabel ? ` (${variantLabel})` : ''} to bag`}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  justAdded
                    ? 'bg-[#B45309] text-white'
                    : 'bg-[#141413] text-white hover:bg-[#292926]'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Added</span>
                  </>
                ) : isOutOfStock ? (
                  <span>Sold Out</span>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add to Bag</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative bg-white border border-[#E6E2D8] rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        {onToggleCompare && (
          <button
            type="button"
            onClick={() => onToggleCompare(product)}
            aria-pressed={isCompared}
            aria-label={
              isCompared
                ? `Remove ${product.title} from comparison`
                : `Compare ${product.title}`
            }
            title={isCompared ? 'Remove from compare' : 'Add to compare'}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              isCompared
                ? 'bg-[#141413] border-[#141413] text-white'
                : 'bg-white/90 border-[#E6E2D8] text-[#57534E] hover:text-[#141413]'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onToggleWishlist(product)}
          aria-pressed={isWishlisted}
          aria-label={
            isWishlisted
              ? `Remove ${product.title} from saved items`
              : `Save ${product.title} to wishlist`
          }
          className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            isWishlisted
              ? 'bg-white border-[#B45309] text-[#B45309]'
              : 'bg-white/90 border-[#E6E2D8] text-[#57534E] hover:text-[#141413]'
          }`}
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-[#B45309]' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onInspectProduct(product)}
        aria-label={`Inspect ${product.title}`}
        className="text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B45309] cursor-pointer"
      >
        <div className="aspect-[4/3] w-full bg-[#F2EFE9] overflow-hidden">
          <ResilientImage
            src={product.image}
            alt={product.title}
            fallbackTitle={product.title}
            fit="contain"
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>

        <div className="px-5 pt-4 pb-2">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#57534E] mb-1.5">
            <span className="truncate">{formatCategoryLabel(product.category)}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Star className="w-3 h-3 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
              <span className="font-mono-tabular">{product.rating.rate.toFixed(1)}</span>
            </span>
            {product.discountPercentage && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B45309] font-medium shrink-0">
                  -{product.discountPercentage}%
                </span>
              </>
            )}
          </div>

          <h3 className="font-sans text-base font-semibold text-[#141413] leading-snug line-clamp-2 min-h-[2.75rem]">
            {product.title}
          </h3>
        </div>
      </button>

      {/* Inline Variant Picker (Color Swatches + Size Buttons) */}
      <div className="px-5 py-2.5 border-t border-[#E6E2D8]/60 bg-[#FAF9F6]/60 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label={`${product.title} ${variants.colorLabel}`}
          >
            {variants.colors.map((opt) => {
              const active = selectedColor?.id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={`${opt.label}${opt.priceDelta > 0 ? ` (+${formatPrice(opt.priceDelta)})` : ''}`}
                  aria-label={`${opt.label}`}
                  aria-pressed={active}
                  onClick={() => setSelectedColorId(opt.id)}
                  className={`w-4 h-4 rounded-full border transition-all cursor-pointer ${
                    active
                      ? 'border-[#141413] ring-1 ring-[#141413] ring-offset-1 scale-110'
                      : 'border-[#141413]/20 hover:border-[#141413]/60'
                  }`}
                  style={{ backgroundColor: opt.hex }}
                />
              );
            })}
          </div>
          <span className="text-[11px] text-[#57534E] truncate max-w-[140px]">
            {selectedColor?.label}
          </span>
        </div>

        <div
          className="flex items-center gap-1 flex-wrap"
          role="group"
          aria-label={`${product.title} ${variants.sizeLabel}`}
        >
          {variants.sizes.map((opt) => {
            const active = selectedSize?.id === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedSizeId(opt.id)}
                className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-white text-[#141413] border-[#E6E2D8] hover:border-[#141413]/50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-5 pb-4 pt-3 flex items-center justify-between gap-3 border-t border-[#E6E2D8]">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-mono-tabular text-[15px] font-semibold text-[#141413]">
            {formatPrice(unitPrice)}
          </span>
          {displayOriginalPrice && (
            <span className="font-mono-tabular text-xs text-[#57534E] line-through">
              {formatPrice(displayOriginalPrice)}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleQuickAdd}
          aria-label={`Add ${product.title}${variantLabel ? ` (${variantLabel})` : ''} to bag`}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
            justAdded
              ? 'bg-[#B45309] text-white'
              : 'bg-[#141413] text-white hover:bg-[#292926]'
          }`}
        >
          {justAdded ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Added</span>
            </>
          ) : isOutOfStock ? (
            <span>Sold Out</span>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add to Bag</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
};
