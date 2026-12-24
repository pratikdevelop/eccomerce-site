import React, { useEffect } from 'react';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { WishlistItem } from '../utils/cart';
import { formatCategoryLabel } from '../utils/catalog';
import { useCurrency } from '../context/CurrencyContext';
import { ResilientImage } from './ResilientImage';

interface WishlistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: WishlistItem[];
  onRemoveItem: (productId: string) => void;
  onMoveToBag: (item: WishlistItem) => void;
  onInspectById: (productId: string) => void;
}

export const WishlistDrawer: React.FC<WishlistDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onRemoveItem,
  onMoveToBag,
  onInspectById,
}) => {
  const { formatPrice } = useCurrency();
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/45 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Saved Items"
        className="w-full max-w-md h-full bg-[#FAF9F6] border-l border-[#E6E2D8] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-white border-b border-[#E6E2D8] flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-medium text-[#141413]">
            Saved Items ({items.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved items"
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-12 h-12 rounded-full bg-[#F2EFE9] border border-[#E6E2D8] flex items-center justify-center text-[#57534E] mb-4">
                <Heart className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-medium text-[#141413] mb-2">
                No saved items yet
              </h3>
              <p className="text-sm text-[#57534E] max-w-xs mb-6">
                Tap the heart icon on any product to keep it here for later.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E2D8]">
              {items.map((item) => (
                <li key={item.productId} className="py-4 flex gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      onInspectById(item.productId);
                      onClose();
                    }}
                    aria-label={`Inspect saved item ${item.title}`}
                    className="w-20 h-20 rounded-lg overflow-hidden border border-[#E6E2D8] bg-[#F2EFE9] shrink-0 cursor-pointer"
                  >
                    <ResilientImage src={item.image} alt={item.title} fit="contain" />
                  </button>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#141413] line-clamp-1">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#57534E] mt-0.5">
                          {formatCategoryLabel(item.category)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId)}
                        aria-label={`Remove ${item.title} from saved items`}
                        className="p-1 text-[#57534E] hover:text-red-700 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3 mt-3">
                      <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                        {formatPrice(item.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMoveToBag(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-white text-xs font-medium rounded-md hover:bg-[#292926] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                        <span>Move to Bag</span>
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
};
