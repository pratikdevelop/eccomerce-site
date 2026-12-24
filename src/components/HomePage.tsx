import React from 'react';
import { ArrowRight, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { formatCategoryLabel, Product } from '../utils/catalog';
import { ParsedRoute } from '../utils/router';
import { ProductCard } from './ProductCard';
import { ResilientImage } from './ResilientImage';

interface HomePageProps {
  products: Product[];
  categories: string[];
  categoryCounts: Record<string, number>;
  loading: boolean;
  activeSourceLabel: string;
  wishlistIds: Set<string>;
  compareIds: Set<string>;
  onToggleWishlist: (product: Product) => void;
  onToggleCompare: (product: Product) => void;
  onInspectProduct: (product: Product) => void;
  onAddToBag: (
    product: Product,
    quantity?: number,
    variantLabel?: string,
    unitPrice?: number
  ) => void;
  onNavigate: (route: ParsedRoute) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  categories,
  categoryCounts,
  loading,
  activeSourceLabel,
  wishlistIds,
  compareIds,
  onToggleWishlist,
  onToggleCompare,
  onInspectProduct,
  onAddToBag,
  onNavigate,
}) => {
  const featuredProducts = products.slice(0, 6);
  const highlightCategories = categories.slice(0, 4);

  return (
    <div>
      {/* Editorial Hero */}
      <section className="border-b border-[#E6E2D8] bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] tracking-wide mb-5">
                  <span>Velorie</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeSourceLabel}</span>
                  {products.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{products.length} Pieces</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-[#141413] leading-[1.08] [text-wrap:balance] mb-5">
                  Simple pieces for home and every day.
                </h1>

                <p className="text-base text-[#57534E] leading-relaxed max-w-md mb-8">
                  Browse beauty, fragrances, furniture, home decor, kitchen tools, watches, and sunglasses. Pick finishes right on each card. Add a gift note at checkout.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'shop' })}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Shop Now</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'about' })}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>About Velorie</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative w-full h-full min-h-[280px] lg:min-h-[380px] aspect-[16/9] lg:aspect-auto rounded-xl overflow-hidden border border-[#E6E2D8] bg-[#F2EFE9]">
                <img
                  src="/src/assets/images/hero_atelier_collection_1795609435596.jpg"
                  alt="Velorie collection display featuring headphones, a table lamp, and a wristwatch on stone"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Trust Strip */}
      <section className="border-b border-[#E6E2D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
          <div className="flex items-center gap-3">
            <Truck className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#141413]">Standard &amp; Express Options</p>
              <p className="text-[#57534E]">Rates shown clearly before you place an order</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#141413]">Flexible Checkout</p>
              <p className="text-[#57534E]">Pay via Razorpay, card, or cash on delivery</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RefreshCw className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#141413]">Order Tracking &amp; Requests</p>
              <p className="text-[#57534E]">Track orders and request returns from your account</p>
            </div>
          </div>
        </div>
      </section>

      {/* Category Gateway Cards */}
      {highlightCategories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-1.5">
                Shop by Category
              </p>
              <h2 className="font-display text-3xl font-medium text-[#141413] tracking-tight">
                Explore Categories
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop' })}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#B45309] hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>All {categories.length} categories</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {highlightCategories.map((cat) => {
              const sample = products.find((p) => p.category === cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onNavigate({ page: 'shop', category: cat })}
                  className="group text-left bg-white border border-[#E6E2D8] rounded-xl overflow-hidden hover:border-[#141413]/40 transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#F2EFE9] overflow-hidden">
                    {sample ? (
                      <ResilientImage
                        src={sample.image}
                        alt={formatCategoryLabel(cat)}
                        fit="contain"
                        className="group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    ) : null}
                  </div>
                  <div className="p-4 flex items-baseline justify-between gap-2">
                    <span className="font-display text-lg font-medium text-[#141413] truncate">
                      {formatCategoryLabel(cat)}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#57534E] shrink-0">
                      {categoryCounts[cat] ?? 0}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Objects with Inline Variant Pickers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-1.5">
              Choose Options &amp; Add Quickly
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight">
              Featured Picks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>View All Products</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#F2EFE9]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-20 bg-[#E6E2D8] rounded" />
                  <div className="h-5 w-3/4 bg-[#E6E2D8] rounded" />
                  <div className="h-9 w-full bg-[#E6E2D8] rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                variant="grid"
                isWishlisted={wishlistIds.has(product.id)}
                isCompared={compareIds.has(product.id)}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onInspectProduct={onInspectProduct}
                onAddToBag={onAddToBag}
              />
            ))}
          </div>
        )}
      </section>

      {/* Craftsmanship Teaser Banner */}
      <section className="border-t border-[#E6E2D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E6E2D8] bg-[#F2EFE9]">
                <img
                  src="/src/assets/images/story_craftsmanship_studio_1795609436837.jpg"
                  alt="Velorie materials table with walnut wood, brass details, and linen swatches"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium">
                About Velorie
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight [text-wrap:balance]">
                Calm design for everyday shopping.
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed">
                Velorie brings together home decor, kitchen tools, beauty, fragrance, watches, and sunglasses in one quiet space. Compare items side by side. Save favorites. Check out in minutes.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'about' })}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
              >
                <span>Learn More</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
