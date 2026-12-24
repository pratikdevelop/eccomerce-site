import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import {
  formatCategoryLabel,
  Product,
  SortOption,
} from '../utils/catalog';
import { ProductCard } from './ProductCard';
import { ResilientImage } from './ResilientImage';

interface CatalogSectionProps {
  products: Product[];
  filteredProducts: Product[];
  categories: string[];
  categoryCounts: Record<string, number>;
  brands: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  minRating: number;
  onMinRatingChange: (value: number) => void;
  inStockOnly: boolean;
  onInStockOnlyChange: (value: boolean) => void;
  onSaleOnly: boolean;
  onSaleOnlyChange: (value: boolean) => void;
  wishlistIds: Set<string>;
  onToggleWishlist: (product: Product) => void;
  compareIds?: Set<string>;
  onToggleCompare?: (product: Product) => void;
  recentlyViewedProducts?: Product[];
  loading: boolean;
  error: string | null;
  activeSourceLabel: string;
  onRetry: () => void;
  onOpenApiConfig: () => void;
  onLoadDemoCatalog: () => void;
  onInspectProduct: (product: Product) => void;
  onAddToBag: (
    product: Product,
    quantity?: number,
    variantLabel?: string,
    unitPrice?: number
  ) => void;
}

const PAGE_SIZE = 9;
type ViewMode = 'grid' | 'list';

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  filteredProducts,
  categories,
  categoryCounts,
  brands,
  selectedCategory,
  onSelectCategory,
  selectedBrand,
  onSelectBrand,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  minRating,
  onMinRatingChange,
  inStockOnly,
  onInStockOnlyChange,
  onSaleOnly,
  onSaleOnlyChange,
  wishlistIds,
  onToggleWishlist,
  compareIds = new Set<string>(),
  onToggleCompare,
  recentlyViewedProducts = [],
  loading,
  error,
  activeSourceLabel,
  onRetry,
  onOpenApiConfig,
  onLoadDemoCatalog,
  onInspectProduct,
  onAddToBag,
}) => {
  const { formatPrice } = useCurrency();
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    selectedCategory,
    selectedBrand,
    searchQuery,
    sortBy,
    minPrice,
    maxPrice,
    minRating,
    inStockOnly,
    onSaleOnly,
    products.length,
  ]);

  const activeAdvancedCount =
    (minPrice.trim() ? 1 : 0) +
    (maxPrice.trim() ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (onSaleOnly ? 1 : 0) +
    (selectedBrand !== 'all' ? 1 : 0);

  const handleClearFilters = () => {
    onSelectCategory('all');
    onSelectBrand('all');
    onSearchChange('');
    onSortChange('featured');
    onMinPriceChange('');
    onMaxPriceChange('');
    onMinRatingChange(0);
    onInStockOnlyChange(false);
    onSaleOnlyChange(false);
  };

  const activeChips: { key: string; label: string; onClear: () => void }[] = [];
  if (selectedCategory !== 'all') {
    activeChips.push({
      key: 'category',
      label: formatCategoryLabel(selectedCategory),
      onClear: () => onSelectCategory('all'),
    });
  }
  if (selectedBrand !== 'all') {
    activeChips.push({
      key: 'brand',
      label: `Brand: ${selectedBrand}`,
      onClear: () => onSelectBrand('all'),
    });
  }
  if (searchQuery.trim()) {
    activeChips.push({
      key: 'search',
      label: `"${searchQuery.trim()}"`,
      onClear: () => onSearchChange(''),
    });
  }
  if (minPrice.trim()) {
    activeChips.push({
      key: 'minPrice',
      label: `Min $${minPrice.trim()}`,
      onClear: () => onMinPriceChange(''),
    });
  }
  if (maxPrice.trim()) {
    activeChips.push({
      key: 'maxPrice',
      label: `Max $${maxPrice.trim()}`,
      onClear: () => onMaxPriceChange(''),
    });
  }
  if (minRating > 0) {
    activeChips.push({
      key: 'rating',
      label: `${minRating}+ stars`,
      onClear: () => onMinRatingChange(0),
    });
  }
  if (inStockOnly) {
    activeChips.push({
      key: 'stock',
      label: 'In stock',
      onClear: () => onInStockOnlyChange(false),
    });
  }
  if (onSaleOnly) {
    activeChips.push({
      key: 'sale',
      label: 'On sale',
      onClear: () => onSaleOnlyChange(false),
    });
  }

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredProducts.length - visibleProducts.length);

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
            Velorie Catalog · {activeSourceLabel}
          </p>
          <h2
            id="collection-heading"
            className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight"
          >
            All Products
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

      {/* Storefront Toolbar: Live Search, View Toggle, Filters, Sort & Categories */}
      <div className="flex flex-col gap-4 pb-8 mb-8 border-b border-[#E6E2D8]">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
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
              placeholder="Search products, brands, SKU..."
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

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <span className="text-xs text-[#57534E] font-mono-tabular whitespace-nowrap">
              {loading
                ? 'Loading...'
                : `${filteredProducts.length} of ${products.length} items`}
            </span>

            {/* Grid / List View Switcher */}
            <div
              role="group"
              aria-label="Listing view mode"
              className="inline-flex items-center p-1 bg-[#F2EFE9] rounded-lg"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57534E] hover:text-[#141413]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57534E] hover:text-[#141413]'
                }`}
              >
                <List className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters}
              className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showFilters || activeAdvancedCount > 0
                  ? 'bg-[#141413] text-white border-[#141413]'
                  : 'bg-white text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
              }`}
            >
              Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
            </button>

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
                <option value="discount-desc">Best Savings</option>
              </select>
            </div>
          </div>
        </div>

        {/* Collapsible Advanced Filters Panel */}
        {showFilters && (
          <div className="p-5 bg-white border border-[#E6E2D8] rounded-xl space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <label htmlFor="filter-min-price" className="block text-xs font-medium text-[#57534E] mb-1.5">
                  Min Price ($)
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min="0"
                  step="1"
                  value={minPrice}
                  onChange={(e) => onMinPriceChange(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm font-mono-tabular text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label htmlFor="filter-max-price" className="block text-xs font-medium text-[#57534E] mb-1.5">
                  Max Price ($)
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min="0"
                  step="1"
                  value={maxPrice}
                  onChange={(e) => onMaxPriceChange(e.target.value)}
                  placeholder="Any"
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm font-mono-tabular text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label htmlFor="filter-brand" className="block text-xs font-medium text-[#57534E] mb-1.5">
                  Brand / Maker
                </label>
                <select
                  id="filter-brand"
                  value={selectedBrand}
                  onChange={(e) => onSelectBrand(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
                >
                  <option value="all">All Brands</option>
                  {brands.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#57534E] mb-1.5">
                  Minimum Rating
                </span>
                <div className="flex items-center gap-1 p-1 bg-[#F2EFE9] rounded-lg">
                  {[
                    { val: 0, label: 'All' },
                    { val: 3.5, label: '3.5+' },
                    { val: 4.0, label: '4.0+' },
                    { val: 4.5, label: '4.5+' },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onMinRatingChange(opt.val)}
                      className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        minRating === opt.val
                          ? 'bg-white text-[#141413] shadow-xs'
                          : 'text-[#57534E] hover:text-[#141413]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E6E2D8]">
              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex items-center gap-2 text-sm text-[#141413] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => onInStockOnlyChange(e.target.checked)}
                    className="w-4 h-4 accent-[#141413] rounded cursor-pointer"
                  />
                  <span>In stock only</span>
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-[#141413] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onSaleOnly}
                    onChange={(e) => onSaleOnlyChange(e.target.checked)}
                    className="w-4 h-4 accent-[#141413] rounded cursor-pointer"
                  />
                  <span>On sale only</span>
                </label>
              </div>

              {activeAdvancedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onMinPriceChange('');
                    onMaxPriceChange('');
                    onMinRatingChange(0);
                    onInStockOnlyChange(false);
                    onSaleOnlyChange(false);
                    onSelectBrand('all');
                  }}
                  className="text-xs font-medium text-[#B45309] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* Interactive Category Tabs with Item Counts */}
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
              All Items <span className="font-mono-tabular opacity-65 ml-0.5">{categoryCounts.all ?? products.length}</span>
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
                {formatCategoryLabel(cat)}{' '}
                <span className="font-mono-tabular opacity-65 ml-0.5">{categoryCounts[cat] ?? 0}</span>
              </button>
            ))}
          </div>
        )}

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] uppercase tracking-wider text-[#57534E] mr-1">Active:</span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E6E2D8] rounded-md text-xs text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3 text-[#57534E]" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-medium text-[#B45309] hover:underline ml-1 cursor-pointer"
            >
              Clear all
            </button>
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
            We couldn&apos;t load products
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
            No products match your search
          </h3>
          <p className="text-sm text-[#57534E] mb-6">
            Try a different keyword or clear one of your filters.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      )}

      {/* Product Grid or List View */}
      {!loading && !error && visibleProducts.length > 0 && (
        <>
          {viewMode === 'grid' ? (
            <div
              data-testid="product-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
            >
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  variant="grid"
                  isWishlisted={wishlistIds.has(product.id)}
                  isCompared={compareIds.has(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onInspectProduct={onInspectProduct}
                  onAddToBag={(p, qty, variantLabel, unitPrice) =>
                    onAddToBag(p, qty, variantLabel, unitPrice)
                  }
                />
              ))}
            </div>
          ) : (
            <div data-testid="product-list" className="space-y-4">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  variant="list"
                  isWishlisted={wishlistIds.has(product.id)}
                  isCompared={compareIds.has(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onInspectProduct={onInspectProduct}
                  onAddToBag={(p, qty, variantLabel, unitPrice) =>
                    onAddToBag(p, qty, variantLabel, unitPrice)
                  }
                />
              ))}
            </div>
          )}

          {remainingCount > 0 && (
            <div className="mt-12 text-center">
              <p className="text-xs text-[#57534E] font-mono-tabular mb-3">
                Showing {visibleProducts.length} of {filteredProducts.length} items
              </p>
              <button
                type="button"
                onClick={() => setVisibleCount((curr) => curr + PAGE_SIZE)}
                className="px-6 py-3 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors cursor-pointer"
              >
                Show More ({remainingCount} remaining)
              </button>
            </div>
          )}
        </>
      )}

      {/* Recently Viewed Strip */}
      {!loading && recentlyViewedProducts.length > 0 && (
        <div className="mt-16 pt-12 border-t border-[#E6E2D8]">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-1">
                Pick Up Where You Left Off
              </p>
              <h3 className="font-display text-2xl font-medium text-[#141413]">
                Recently Viewed
              </h3>
            </div>
            <span className="font-mono-tabular text-xs text-[#57534E]">
              {recentlyViewedProducts.length} item{recentlyViewedProducts.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {recentlyViewedProducts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onInspectProduct(item)}
                className="group text-left bg-white border border-[#E6E2D8] rounded-xl overflow-hidden hover:border-[#141413]/40 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-[#F2EFE9] overflow-hidden">
                  <ResilientImage
                    src={item.image}
                    alt={item.title}
                    fallbackTitle={item.title}
                    fit="contain"
                    className="group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#57534E] truncate">
                    {formatCategoryLabel(item.category)}
                  </p>
                  <p className="text-sm font-medium text-[#141413] line-clamp-1 mt-0.5">
                    {item.title}
                  </p>
                  <p className="font-mono-tabular text-xs font-semibold text-[#141413] mt-1">
                    {formatPrice(item.price)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
