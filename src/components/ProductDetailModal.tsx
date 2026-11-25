import React, { useEffect, useState } from 'react';
import { Minus, Plus, Star, X, Check } from 'lucide-react';
import { formatCategoryLabel, formatCurrency, Product } from '../utils/catalog';
import { ResilientImage } from './ResilientImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToBag,
}) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setSelectedImageIndex(0);
    setQuantity(1);
    setJustAdded(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!product) {
    return null;
  }

  const gallery = product.images.length > 0 ? product.images : [product.image];
  const activeImage = gallery[selectedImageIndex] ?? product.image;

  const handleAdd = () => {
    onAddToBag(product, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#141413]/50 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdp-title"
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-[#E6E2D8] rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product detail view"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-lg bg-[#FAF9F6] border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Sticky / Gallery Left */}
          <div className="bg-[#F2EFE9] p-6 sm:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#E6E2D8]">
            <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#F2EFE9]">
              <ResilientImage
                src={activeImage}
                alt={product.title}
                fallbackTitle={product.title}
                fit="contain"
              />
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-3 mt-4 overflow-x-auto pb-1">
                {gallery.slice(0, 5).map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    aria-label={`View image ${idx + 1} of ${product.title}`}
                    className={`w-16 h-16 rounded-lg overflow-hidden border shrink-0 cursor-pointer transition-colors ${
                      idx === selectedImageIndex
                        ? 'border-[#141413] ring-1 ring-[#141413]'
                        : 'border-[#E6E2D8] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage src={imgUrl} alt="" fit="cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module Right */}
          <div className="p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] uppercase tracking-wider mb-3 pr-10">
                <span>{formatCategoryLabel(product.category)}</span>
                {product.brand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.brand}</span>
                  </>
                )}
                {product.sku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{product.sku}</span>
                  </>
                )}
              </div>

              <h2
                id="pdp-title"
                className="font-display text-2xl sm:text-3xl font-medium text-[#141413] leading-tight [text-wrap:balance] mb-4"
              >
                {product.title}
              </h2>

              <div className="flex items-center justify-between gap-4 pb-5 mb-5 border-b border-[#E6E2D8]">
                <span className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                  {formatCurrency(product.price)}
                </span>
                <div className="flex items-center gap-1.5 text-sm text-[#57534E]">
                  <Star className="w-4 h-4 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
                  <span className="font-mono-tabular font-medium text-[#141413]">
                    {product.rating.rate.toFixed(1)}
                  </span>
                  <span>({product.rating.count} reviews)</span>
                </div>
              </div>

              <p className="text-sm sm:text-base text-[#57534E] leading-relaxed mb-6">
                {product.description}
              </p>

              <div className="text-xs text-[#57534E] mb-6">
                {product.stock !== undefined
                  ? product.stock > 0
                    ? `In stock · ${product.stock} available for dispatch`
                    : 'Currently out of stock'
                  : 'In stock · Ready to dispatch'}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E6E2D8] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center justify-between border border-[#E6E2D8] rounded-lg px-2 py-1.5 bg-[#FAF9F6]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#E6E2D8]/50 text-[#141413] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span
                  aria-label="Selected quantity"
                  className="w-10 text-center font-mono-tabular text-sm font-medium text-[#141413]"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Increase quantity"
                  className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#E6E2D8]/50 text-[#141413] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
              >
                {justAdded ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <span>Add to Bag · {formatCurrency(product.price * quantity)}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
