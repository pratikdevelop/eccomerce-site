import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowLeftRight, Check, Heart, Link2, Minus, Plus, Star, Trash2, X } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { ProductReviewRecord, subscribeToProductReviews } from '../services/storefrontDb';
import { formatCategoryLabel, Product } from '../utils/catalog';
import { formatVariantLabel, getProductVariants } from '../utils/variants';
import { ResilientImage } from './ResilientImage';

interface ProductDetailModalProps {
  product: Product | null;
  relatedProducts: Product[];
  isWishlisted: boolean;
  isCompared?: boolean;
  user: User | null;
  isCloudReady: boolean;
  guestReviews: ProductReviewRecord[];
  onSubmitReview: (params: {
    productId: string;
    reviewerName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onDeleteReview: (review: ProductReviewRecord) => Promise<void>;
  onToggleWishlist: (product: Product) => void;
  onToggleCompare?: (product: Product) => void;
  onInspectProduct: (product: Product) => void;
  onClose: () => void;
  onAddToBag: (
    product: Product,
    quantity: number,
    variantLabel?: string,
    unitPrice?: number
  ) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  relatedProducts,
  isWishlisted,
  isCompared = false,
  user,
  isCloudReady,
  guestReviews,
  onSubmitReview,
  onDeleteReview,
  onToggleWishlist,
  onToggleCompare,
  onInspectProduct,
  onClose,
  onAddToBag,
}) => {
  const { formatPrice } = useCurrency();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedColorId, setSelectedColorId] = useState('');
  const [selectedSizeId, setSelectedSizeId] = useState('');

  const [cloudReviews, setCloudReviews] = useState<ProductReviewRecord[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedImageIndex(0);
    setQuantity(1);
    setJustAdded(false);
    setCopiedLink(false);
    if (product) {
      const variants = getProductVariants(product);
      setSelectedColorId(variants.colors[0]?.id ?? '');
      setSelectedSizeId(variants.sizes[0]?.id ?? '');
    } else {
      setSelectedColorId('');
      setSelectedSizeId('');
    }
    setReviewError(null);
    setReviewSuccess(null);
    setReviewRating(5);
    setHoverRating(0);
    setReviewComment('');
    setReviewerName((prev) => prev || user?.displayName || user?.email?.split('@')[0] || '');
  }, [product?.id, user]);

  useEffect(() => {
    if (!product?.id) {
      setCloudReviews([]);
      return;
    }
    const unsub = subscribeToProductReviews(
      product.id,
      (rows) => setCloudReviews(rows),
      () => setCloudReviews([])
    );
    return () => unsub();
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

  const userReviewsForProduct = useMemo(() => {
    if (!product) return [] as ProductReviewRecord[];
    const matchingGuest = guestReviews.filter((r) => r.productId === product.id);
    return [...cloudReviews, ...matchingGuest].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [product, cloudReviews, guestReviews]);

  if (!product) {
    return null;
  }

  const catalogReviews = product.reviews ?? [];
  const totalReviewCount = userReviewsForProduct.length + catalogReviews.length;
  const exactCombinedRating = (() => {
    if (userReviewsForProduct.length === 0) return product.rating.rate;
    const baseWeight =
      catalogReviews.length > 0
        ? catalogReviews.length
        : Math.max(1, Math.min(product.rating.count || 0, 10));
    const userSum = userReviewsForProduct.reduce((sum, r) => sum + r.rating, 0);
    return (
      (product.rating.rate * baseWeight + userSum) /
      (baseWeight + userReviewsForProduct.length)
    );
  })();

  const gallery = product.images.length > 0 ? product.images : [product.image];
  const activeImage = gallery[selectedImageIndex] ?? product.image;
  const isOutOfStock = product.stock !== undefined && product.stock <= 0;

  const specRows: Array<{ label: string; value: string }> = [];
  if (product.brand) specRows.push({ label: 'Brand', value: product.brand });
  if (product.sku) specRows.push({ label: 'SKU', value: product.sku });
  if (product.dimensions) {
    specRows.push({
      label: 'Dimensions',
      value: `${product.dimensions.width} × ${product.dimensions.height} × ${product.dimensions.depth} cm`,
    });
  }
  if (product.weight) specRows.push({ label: 'Weight', value: `${product.weight} kg` });
  if (product.shippingInformation) {
    specRows.push({ label: 'Dispatch', value: product.shippingInformation });
  }
  if (product.warrantyInformation) {
    specRows.push({ label: 'Warranty', value: product.warrantyInformation });
  }
  if (product.returnPolicy) specRows.push({ label: 'Returns', value: product.returnPolicy });

  const variants = getProductVariants(product);
  const selectedColor =
    variants.colors.find((c) => c.id === selectedColorId) ?? variants.colors[0] ?? null;
  const selectedSize =
    variants.sizes.find((s) => s.id === selectedSizeId) ?? variants.sizes[0] ?? null;
  const unitPrice = Math.max(
    0,
    Math.round(
      (product.price + (selectedColor?.priceDelta ?? 0) + (selectedSize?.priceDelta ?? 0)) * 100
    ) / 100
  );
  const variantLabel = formatVariantLabel(selectedColor, selectedSize);

  const handleCopyShareLink = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(
      product.id
    )}`;
    const finishCopied = () => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl).then(finishCopied).catch(finishCopied);
    } else {
      finishCopied();
    }
  };

  const handleAdd = () => {
    if (isOutOfStock) return;
    onAddToBag(product, quantity, variantLabel || undefined, unitPrice);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = reviewerName.trim();
    const trimmedComment = reviewComment.trim();
    if (trimmedName.length < 2) {
      setReviewError('Enter your name (at least 2 characters).');
      return;
    }
    if (trimmedComment.length < 5) {
      setReviewError('Share a short review (at least 5 characters).');
      return;
    }
    setReviewError(null);
    setReviewSuccess(null);
    setSubmittingReview(true);
    try {
      await onSubmitReview({
        productId: product.id,
        reviewerName: trimmedName,
        rating: reviewRating,
        comment: trimmedComment,
      });
      setReviewComment('');
      setReviewRating(5);
      setReviewSuccess(
        isCloudReady
          ? 'Thank you — your review is published and synced.'
          : 'Thank you — your review is saved on this device.'
      );
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Unable to submit your review. Please try again.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDelete = async (review: ProductReviewRecord) => {
    setDeletingReviewId(review.id);
    try {
      await onDeleteReview(review);
    } finally {
      setDeletingReviewId(null);
    }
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
        className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white border border-[#E6E2D8] rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product detail view"
          className="sticky top-4 float-right mr-4 mt-4 z-20 w-10 h-10 rounded-lg bg-[#FAF9F6] border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Primary Contiguous Purchase Module */}
        <div className="grid grid-cols-1 md:grid-cols-2 clear-both -mt-14">
          {/* Gallery Left */}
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
                {gallery.slice(0, 6).map((imgUrl, idx) => (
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

          {/* Purchase Module Right */}
          <div className="p-6 sm:p-8 md:pr-14 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] uppercase tracking-wider mb-3">
                <span>{formatCategoryLabel(product.category)}</span>
                {product.brand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.brand}</span>
                  </>
                )}
              </div>

              <h2
                id="pdp-title"
                className="font-display text-2xl sm:text-3xl font-medium text-[#141413] leading-tight [text-wrap:balance] mb-4"
              >
                {product.title}
              </h2>

              <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5 mb-5 border-b border-[#E6E2D8]">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                    {formatPrice(unitPrice)}
                  </span>
                  {product.originalPrice && product.discountPercentage && (
                    <>
                      <span className="font-mono-tabular text-sm text-[#57534E] line-through">
                        {formatPrice(product.originalPrice)}
                      </span>
                      <span className="text-xs font-medium text-[#B45309]">
                        Save {product.discountPercentage}%
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-sm text-[#57534E]">
                  <Star className="w-4 h-4 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
                  <span className="font-mono-tabular font-medium text-[#141413]">
                    {exactCombinedRating.toFixed(1)}
                  </span>
                  <span>
                    ({totalReviewCount > 0 ? totalReviewCount : product.rating.count} reviews)
                  </span>
                </div>
              </div>

              <p className="text-sm sm:text-base text-[#57534E] leading-relaxed mb-5">
                {product.description}
              </p>

              {/* Selectable Product Variants */}
              <div className="space-y-4 mb-5 pt-4 border-t border-[#E6E2D8]">
                <div>
                  <p className="text-xs font-medium text-[#141413] mb-2">
                    {variants.colorLabel}:{' '}
                    <span className="text-[#57534E] font-normal">{selectedColor?.label}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {variants.colors.map((opt) => {
                      const active = selectedColor?.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedColorId(opt.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-[#141413] bg-[#FAF9F6] text-[#141413] font-medium ring-1 ring-[#141413]'
                              : 'border-[#E6E2D8] bg-white text-[#57534E] hover:border-[#141413]/40'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-[#141413]/15 shrink-0"
                            style={{ backgroundColor: opt.hex }}
                            aria-hidden="true"
                          />
                          <span>{opt.label}</span>
                          {opt.priceDelta > 0 && (
                            <span className="font-mono-tabular text-[10px] text-[#B45309]">
                              +{formatPrice(opt.priceDelta)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#141413] mb-2">
                    {variants.sizeLabel}:{' '}
                    <span className="text-[#57534E] font-normal">{selectedSize?.label}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {variants.sizes.map((opt) => {
                      const active = selectedSize?.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedSizeId(opt.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-[#141413] bg-[#141413] text-white font-medium'
                              : 'border-[#E6E2D8] bg-white text-[#141413] hover:bg-[#F2EFE9]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {opt.priceDelta > 0 && (
                            <span
                              className={`font-mono-tabular text-[10px] ${
                                active ? 'text-amber-300' : 'text-[#B45309]'
                              }`}
                            >
                              +{formatPrice(opt.priceDelta)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <p
                  className={`text-xs font-medium ${
                    isOutOfStock ? 'text-red-700' : 'text-[#57534E]'
                  }`}
                >
                  {product.stock !== undefined
                    ? product.stock > 0
                      ? `${product.availabilityStatus ?? 'In stock'} · ${product.stock} available for dispatch`
                      : 'Currently out of stock'
                    : 'In stock · Ready to dispatch'}
                </p>

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-700">Link copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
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
                disabled={isOutOfStock}
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {justAdded ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Added to Bag</span>
                  </>
                ) : isOutOfStock ? (
                  <span>Out of Stock</span>
                ) : (
                  <span>Add to Bag · {formatPrice(unitPrice * quantity)}</span>
                )}
              </button>

              {onToggleCompare && (
                <button
                  type="button"
                  onClick={() => onToggleCompare(product)}
                  aria-pressed={isCompared}
                  aria-label={isCompared ? `Remove ${product.title} from comparison` : `Compare ${product.title}`}
                  title={isCompared ? 'Remove from compare' : 'Add to compare'}
                  className={`px-3.5 py-3 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    isCompared
                      ? 'bg-[#141413] border-[#141413] text-white'
                      : 'bg-[#FAF9F6] border-[#E6E2D8] text-[#141413] hover:bg-[#F2EFE9]'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleWishlist(product)}
                aria-pressed={isWishlisted}
                aria-label={isWishlisted ? `Remove ${product.title} from saved items` : `Save ${product.title}`}
                className={`px-3.5 py-3 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  isWishlisted
                    ? 'bg-[#B45309]/10 border-[#B45309] text-[#B45309]'
                    : 'bg-[#FAF9F6] border-[#E6E2D8] text-[#141413] hover:bg-[#F2EFE9]'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${isWishlisted ? 'fill-[#B45309]' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>

        {/* Rich Specifications & Customer Reviews */}
        <div className="border-t border-[#E6E2D8] bg-[#FAF9F6] p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
          {specRows.length > 0 && (
            <div className="md:col-span-5">
              <h3 className="font-sans text-xs uppercase tracking-widest text-[#57534E] font-semibold mb-4">
                Specifications &amp; Care
              </h3>
              <dl className="divide-y divide-[#E6E2D8] border-t border-b border-[#E6E2D8]">
                {specRows.map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 flex items-baseline justify-between gap-4 text-xs"
                  >
                    <dt className="text-[#57534E] shrink-0">{row.label}</dt>
                    <dd className="text-[#141413] text-right font-medium">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className={specRows.length > 0 ? 'md:col-span-7 space-y-6' : 'md:col-span-12 space-y-6'}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-sans text-xs uppercase tracking-widest text-[#57534E] font-semibold">
                Customer Reviews ({totalReviewCount})
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#57534E]">
                <Star className="w-3.5 h-3.5 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
                <span className="font-mono-tabular font-semibold text-[#141413]">
                  {exactCombinedRating.toFixed(1)}
                </span>
                <span>average</span>
              </span>
            </div>

            {/* Interactive Write a Review Form */}
            <form
              onSubmit={(e) => void handleReviewSubmit(e)}
              className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-4"
              noValidate
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#141413]">Write a Review</p>
                <span className="text-[11px] text-[#57534E]">
                  {isCloudReady ? 'Synced to store catalog' : 'Saved on this device'}
                </span>
              </div>

              <div>
                <p className="text-xs font-medium text-[#141413] mb-1.5">Your Rating</p>
                <div
                  role="radiogroup"
                  aria-label="Star rating"
                  className="inline-flex items-center gap-1"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((starVal) => {
                    const active = starVal <= (hoverRating || reviewRating);
                    return (
                      <button
                        key={starVal}
                        type="button"
                        role="radio"
                        aria-checked={reviewRating === starVal}
                        aria-label={`Rate ${starVal} out of 5 stars`}
                        onMouseEnter={() => setHoverRating(starVal)}
                        onClick={() => setReviewRating(starVal)}
                        className="p-1 rounded hover:bg-[#F2EFE9] cursor-pointer transition-colors"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active
                              ? 'fill-[#B45309] text-[#B45309]'
                              : 'text-[#D6D0C4]'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 font-mono-tabular text-xs font-medium text-[#57534E]">
                    {reviewRating}.0 / 5.0
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="review-author-name"
                    className="block text-xs font-medium text-[#141413] mb-1"
                  >
                    Display Name
                  </label>
                  <input
                    id="review-author-name"
                    type="text"
                    maxLength={80}
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Your Feedback
                  </label>
                  <span className="font-mono-tabular text-[11px] text-[#57534E]">
                    {reviewComment.length}/1000
                  </span>
                </div>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share thoughts on finish, build quality, or how it fits your space..."
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413] resize-y"
                />
              </div>

              {reviewError && <p className="text-xs text-red-700">{reviewError}</p>}
              {reviewSuccess && <p className="text-xs text-emerald-700">{reviewSuccess}</p>}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-[#292926] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>
            </form>

            {/* Reviews List */}
            {userReviewsForProduct.length > 0 || catalogReviews.length > 0 ? (
              <ul className="space-y-3">
                {userReviewsForProduct.map((rev) => {
                  const canDelete =
                    rev.source === 'local' || (isCloudReady && user && rev.userId === user.uid);
                  return (
                    <li
                      key={rev.id}
                      className="bg-white border border-[#B45309]/30 rounded-lg p-4"
                    >
                      <div className="flex items-start justify-between gap-2 text-xs mb-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#141413]">{rev.reviewerName}</span>
                          <span className="text-[10px] uppercase tracking-wider text-[#B45309] font-medium">
                            {rev.source === 'cloud' ? 'Community' : 'Your review'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[#57534E] shrink-0">
                          <span className="inline-flex items-center gap-0.5 text-[#B45309] font-mono-tabular">
                            <Star className="w-3 h-3 fill-[#B45309]" aria-hidden="true" />
                            {rev.rating}.0
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {new Date(rev.createdAtMs).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingReviewId === rev.id}
                              onClick={() => void handleDelete(rev)}
                              aria-label="Delete your review"
                              className="p-1 text-[#57534E] hover:text-red-700 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                        {rev.comment}
                      </p>
                    </li>
                  );
                })}

                {catalogReviews.map((rev, idx) => (
                  <li
                    key={`${rev.reviewerName}-${idx}`}
                    className="bg-white border border-[#E6E2D8] rounded-lg p-4"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-semibold text-[#141413]">{rev.reviewerName}</span>
                      <div className="flex items-center gap-2 text-[#57534E]">
                        <span className="inline-flex items-center gap-0.5 text-[#B45309] font-mono-tabular">
                          <Star className="w-3 h-3 fill-[#B45309]" aria-hidden="true" />
                          {rev.rating}.0
                        </span>
                        {rev.date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {new Date(rev.date).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                      {rev.comment}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#57534E] bg-white border border-[#E6E2D8] rounded-lg p-4">
                No reviews yet. Be the first to share feedback on this piece.
              </p>
            )}
          </div>
        </div>

        {/* Related Objects Strip */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-[#E6E2D8] p-6 sm:p-8 bg-white">
            <h3 className="font-sans text-xs uppercase tracking-widest text-[#57534E] font-semibold mb-4">
              You May Also Consider
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedProducts.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onInspectProduct(rel)}
                  className="text-left group border border-[#E6E2D8] rounded-lg overflow-hidden bg-[#FAF9F6] hover:border-[#141413]/40 transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#F2EFE9] overflow-hidden">
                    <ResilientImage
                      src={rel.image}
                      alt={rel.title}
                      fit="contain"
                      className="group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-xs text-[#57534E] mb-0.5 truncate">
                      {formatCategoryLabel(rel.category)}
                    </p>
                    <p className="text-sm font-medium text-[#141413] line-clamp-1">
                      {rel.title}
                    </p>
                    <p className="font-mono-tabular text-xs font-semibold text-[#141413] mt-1">
                      {formatPrice(rel.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
