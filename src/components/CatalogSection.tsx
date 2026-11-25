import React, { useState } from 'react';
import { AlertCircle, Check, Plus, RefreshCw, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import {
  formatCategoryLabel,
  formatCurrency,
  Product,
  SortOption,
} from '../utils/catalog';
import { ResilientImage } from './ResilientImage';

interface CatalogSectionProps {
  products: Product[];
  filteredProducts: Product[];
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
  loading: boolean;
  error: string | null;
  activeSourceLabel: string;
  onRetry: () => void;
  onOpenApiConfig: () => void;
  onLoadDemoCatalog: () => void;
  onInspectProduct: (product: Product) => void;
  onAddToBag: (product: Product) => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  filteredProducts,
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  loading,
  error,
  activeSourceLabel,
  onRetry,
  onOpenApiConfig,
  onLoadDemoCatalog,
  onInspectProduct,
  onAddToBag,
}) => {
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  const handleQuickAdd = (product: Product) => {
    onAddToBag(product);
    setRecentlyAddedId(product.id);
    window.setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  const handleClearFilters = () => {
    onSelectCategory('all');
    onSearchChange('');
    onSortChange('featured');
  };

  return (
    <section
      id="collection"
      aria-labelledby="collection-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20"
    >
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-2">
            Curated Catalog · {activeSourceLabel}
          </p>
          <h2
            id="collection-heading"
            className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight"
          >
            Current Collection
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenApiConfig}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
            <span>API Source</span>
          </button>
          <button
            type="button"
            onClick={onRetry}
            disabled={loading}
            aria-label="Refresh product catalog"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#57534E] ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Storefront Toolbar: Live Search, Categories & Sort */}
      <div className="flex flex-col gap-4 pb-8 mb-8 border-b border-[#E6E2D8]">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          {/* Live Search */}
          <div className="relative flex-1 max-w-md">
            <label htmlFor="catalog-search" className="sr-only">
              Search products
            </label>
            <Search
              className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search objects, materials, categories..."
              className="w-full pl-10 pr-10 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#141413] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded text-[#57534E] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Sort & Count */}
          <div className="flex items-center justify-between sm:justify-end gap-4">
            <span className="text-xs text-[#57534E] font-mono-tabular whitespace-nowrap">
              {loading
                ? 'Loading...'
                : `${filteredProducts.length} of ${products.length} items`}
            </span>

            <div className="flex items-center gap-2">
              <label htmlFor="catalog-sort" className="text-xs text-[#57534E] whitespace-nowrap">
                Sort
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="px-3 py-2 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating-desc">Top Rated</option>
              </select>
            </div>
          </div>
        </div>

        {/* Interactive Category Tabs */}
        {categories.length > 0 && (
          <div
            role="tablist"
            aria-label="Product categories"
            className="flex items-center gap-1.5 p-1 bg-[#F2EFE9] rounded-lg overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => onSelectCategory('all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#57534E] hover:text-[#141413]'
              }`}
            >
              All Objects
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => onSelectCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57534E] hover:text-[#141413]'
                }`}
              >
                {formatCategoryLabel(cat)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div
          aria-busy="true"
          aria-label="Loading products"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-[#F2EFE9]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-20 bg-[#E6E2D8] rounded" />
                <div className="h-5 w-3/4 bg-[#E6E2D8] rounded" />
                <div className="flex items-center justify-between pt-2">
                  <div className="h-4 w-16 bg-[#E6E2D8] rounded" />
                  <div className="h-9 w-28 bg-[#E6E2D8] rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="bg-white border border-[#E6E2D8] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto text-center"
        >
          <div className="w-11 h-11 rounded-full bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="font-display text-2xl font-medium text-[#141413] mb-2">
            Unable to load catalog feed
          </h3>
          <p className="text-sm text-[#57534E] leading-relaxed mb-6">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry Request
            </button>
            <button
              type="button"
              onClick={onOpenApiConfig}
              className="px-5 py-2.5 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Configure API
            </button>
            <button
              type="button"
              onClick={onLoadDemoCatalog}
              className="px-5 py-2.5 bg-[#F2EFE9] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#E6E2D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Demo Catalog
            </button>
          </div>
        </div>
      )}

      {/* Empty Search / Filter State */}
      {!loading && !error && filteredProducts.length === 0 && (
        <div className="bg-white border border-[#E6E2D8] rounded-xl p-10 text-center max-w-xl mx-auto">
          <h3 className="font-display text-2xl font-medium text-[#141413] mb-2">
            No matching objects found
          </h3>
          <p className="text-sm text-[#57534E] mb-6">
            Try adjusting your search keywords or resetting the active category filter.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      )}

      {/* Responsive 3-Column Product Grid */}
      {!loading && !error && filteredProducts.length > 0 && (
        <div
          data-testid="product-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {filteredProducts.map((product) => {
            const isAdded = recentlyAddedId === product.id;
            return (
              <article
                key={product.id}
                className="group bg-white border border-[#E6E2D8] rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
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

                  <div className="px-5 pt-5 pb-3">
                    <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#57534E] mb-1.5">
                      <span className="truncate">{formatCategoryLabel(product.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Star className="w-3 h-3 fill-[#B45309] text-[#B45309]" aria-hidden="true" />
                        <span className="font-mono-tabular">{product.rating.rate.toFixed(1)}</span>
                      </span>
                    </div>

                    <h3 className="font-sans text-base font-semibold text-[#141413] leading-snug line-clamp-2 min-h-[2.75rem]">
                      {product.title}
                    </h3>
                  </div>
                </button>

                <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-4">
                  <span className="font-mono-tabular text-[15px] font-semibold text-[#141413]">
                    {formatCurrency(product.price)}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleQuickAdd(product)}
                    aria-label={`Add ${product.title} to bag`}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isAdded
                        ? 'bg-[#B45309] text-white'
                        : 'bg-[#FAF9F6] border border-[#E6E2D8] text-[#141413] hover:bg-[#141413] hover:text-white hover:border-[#141413]'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Added</span>
                      </>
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
          })}
        </div>
      )}
    </section>
  );
};
