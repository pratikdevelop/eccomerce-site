import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ParsedRoute } from '../utils/router';

interface AboutPageProps {
  onNavigate: (route: ParsedRoute) => void;
  onOpenApiConfig: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate, onOpenApiConfig }) => {
  return (
    <div className="bg-[#FAF9F6]">
      <section className="border-b border-[#E6E2D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <p className="text-xs uppercase tracking-widest text-[#B45309] font-medium mb-3">
            About Velorie
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#141413] tracking-tight max-w-3xl [text-wrap:balance] mb-6">
            Everyday pieces, chosen with care and easy to shop.
          </h1>
          <p className="text-base sm:text-lg text-[#57534E] leading-relaxed max-w-2xl">
            Velorie brings together beauty, fragrances, furniture, home decor, kitchen tools, watches, and sunglasses. Search fast, compare details, add a gift note, and check out with ease.
          </p>
        </div>
      </section>

      <section className="bg-white border-b border-[#E6E2D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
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

            <div className="lg:col-span-6 space-y-6">
              <h2 className="font-display text-3xl font-medium text-[#141413]">
                What Makes Velorie Simple
              </h2>
              <div className="space-y-5">
                <div className="border-t border-[#E6E2D8] pt-4">
                  <p className="text-sm font-semibold text-[#141413] mb-1">
                    01. Flexible Product Feed
                  </p>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Connect DummyJSON, FakeStoreAPI, Medusa, WooCommerce, or your own REST API from API Source. No code changes required.
                  </p>
                </div>
                <div className="border-t border-[#E6E2D8] pt-4">
                  <p className="text-sm font-semibold text-[#141413] mb-1">
                    02. Saved Lists &amp; Accounts
                  </p>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Shop as a guest anytime. When you sign in, your bag, saved items, addresses, and order history stay synced.
                  </p>
                </div>
                <div className="border-t border-[#E6E2D8] pt-4">
                  <p className="text-sm font-semibold text-[#141413] mb-1">
                    03. Clear Checkout Options
                  </p>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Choose Razorpay, simulated card checkout, or cash on delivery. Add a gift message before placing your order.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#E6E2D8] rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#141413] mb-2">
              Explore the collection or connect your catalog.
            </h2>
            <p className="text-sm text-[#57534E]">
              Browse every category or update your product API in seconds.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
            >
              <span>Shop Now</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenApiConfig}
              className="px-5 py-2.5 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] cursor-pointer"
            >
              API Source
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
