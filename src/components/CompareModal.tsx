import React, { useEffect } from 'react';
import { Plus, Star, Trash2, X } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { formatCategoryLabel, Product } from '../utils/catalog';
import { getProductVariants } from '../utils/variants';
import { ResilientImage } from './ResilientImage';

interface CompareModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onAddToBag: (product: Product) => void;
  onInspect: (product: Product) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  isOpen,
  products,
  onClose,
  onRemove,
  onClear,
  onAddToBag,
  onInspect,
}) => {
  const { formatPrice } = useCurrency();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rows: Array<{
    label: string;
    render: (p: Product) => React.ReactNode;
  }> = [
    {
      label: 'Price',
      render: (p) => (
        <div className="space-y-0.5">
          <span className="font-mono-tabular font-semibold text-[#141413]">
            {formatPrice(p.price)}
          </span>
          {p.originalPrice && p.discountPercentage && (
            <p className="text-[11px] text-[#B45309]">Save {p.discountPercentage}%</p>
          )}
        </div>
      ),
    },
    {
      label: 'Rating',
      render: (p) => (
        <span className="inline-flex items-center gap-1 font-mono-tabular text-[#141413]">
          <Star className="w-3.5 h-3.5 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
          {p.rating.rate.toFixed(1)} ({p.rating.count})
        </span>
      ),
    },
    {
      label: 'Brand',
      render: (p) => p.brand || 'Velorie',
    },
    {
      label: 'Category',
      render: (p) => formatCategoryLabel(p.category),
    },
    {
      label: 'Availability',
      render: (p) =>
        p.stock !== undefined
          ? p.stock > 0
            ? `In stock (${p.stock})`
            : 'Out of stock'
          : 'In stock',
    },
    {
      label: 'Dimensions',
      render: (p) =>
        p.dimensions
          ? `${p.dimensions.width} × ${p.dimensions.height} × ${p.dimensions.depth} cm`
          : '—',
    },
    {
      label: 'Weight',
      render: (p) => (p.weight ? `${p.weight} kg` : '—'),
    },
    {
      label: 'Warranty',
      render: (p) => p.warrantyInformation || 'Standard 1-year coverage',
    },
    {
      label: 'Returns',
      render: (p) => p.returnPolicy || '30-day return window',
    },
    {
      label: 'Dispatch',
      render: (p) => p.shippingInformation || 'Ships in 2–3 business days',
    },
    {
      label: 'Options',
      render: (p) => {
        const variants = getProductVariants(p);
        return (
          <div className="space-y-1">
            <p>
              {variants.colors.length} {variants.colorLabel.toLowerCase()}
              {variants.colors.length === 1 ? '' : 's'}
            </p>
            <p className="text-[#57534E]">
              {variants.sizes.map((s) => s.label).join(' · ')}
            </p>
          </div>
        );
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#141413]/55 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-modal-title"
        className="relative w-full max-w-5xl max-h-[92vh] bg-white border border-[#E6E2D8] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 sm:px-8 py-5 border-b border-[#E6E2D8] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-1">
              Side-by-Side Specs
            </p>
            <h2
              id="compare-modal-title"
              className="font-display text-2xl font-medium text-[#141413]"
            >
              Compare Products ({products.length}/3)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {products.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="px-3 py-2 text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison modal"
              className="w-9 h-9 rounded-lg border border-[#E6E2D8] bg-[#FAF9F6] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 sm:p-8">
          {products.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#57534E]">
              Select up to 3 products from the shop to compare them side by side.
            </div>
          ) : (
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E6E2D8]">
                  <th className="w-36 pb-4 pr-4 align-bottom text-xs uppercase tracking-wider text-[#57534E] font-semibold">
                    Attribute
                  </th>
                  {products.map((product) => (
                    <th key={product.id} className="pb-4 px-3 align-top min-w-[180px]">
                      <div className="space-y-3">
                        <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#F2EFE9] border border-[#E6E2D8]">
                          <button
                            type="button"
                            onClick={() => onInspect(product)}
                            className="w-full h-full cursor-pointer"
                            aria-label={`Inspect ${product.title}`}
                          >
                            <ResilientImage src={product.image} alt={product.title} fit="contain" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemove(product.id)}
                            aria-label={`Remove ${product.title} from comparison`}
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 border border-[#E6E2D8] flex items-center justify-center text-[#57534E] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspect(product)}
                          className="text-left text-sm font-semibold text-[#141413] hover:underline line-clamp-2 cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <button
                          type="button"
                          disabled={product.stock !== undefined && product.stock <= 0}
                          onClick={() => onAddToBag(product)}
                          className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-[#292926] cursor-pointer disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add to Bag</span>
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E2D8] text-xs">
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 font-medium text-[#57534E]">{row.label}</td>
                    {products.map((product) => (
                      <td key={product.id} className="py-3 px-3 text-[#141413] align-top">
                        {row.render(product)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
