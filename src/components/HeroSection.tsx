import React from 'react';
import { ArrowDownRight } from 'lucide-react';

interface HeroSectionProps {
  totalProducts: number;
  activeSourceLabel: string;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  totalProducts,
  activeSourceLabel,
}) => {
  return (
    <section
      id="top"
      className="border-b border-[#E6E2D8] bg-[#FAF9F6]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#57534E] tracking-wide mb-5">
                <span>Autumn Edition</span>
                <span aria-hidden="true">·</span>
                <span>{activeSourceLabel}</span>
                {totalProducts > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{totalProducts} Objects</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-[#141413] leading-[1.08] [text-wrap:balance] mb-5">
                Tactile objects for calm, deliberate living.
              </h1>

              <p className="text-base text-[#57534E] leading-relaxed max-w-md mb-8">
                Browse a live-synced storefront connected directly to configurable REST product feeds, complete with instant search, detail inspection, and synced bag checkout.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#collection"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
              >
                <span>Explore Collection</span>
                <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <span className="text-xs text-[#57534E] whitespace-nowrap">
                Complimentary shipping over $150
              </span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative w-full h-full min-h-[280px] lg:min-h-[380px] aspect-[16/9] lg:aspect-auto rounded-xl overflow-hidden border border-[#E6E2D8] bg-[#F2EFE9]">
              <img
                src="/src/assets/images/hero_atelier_collection_1795609435596.jpg"
                alt="Curated wireless headphones, ceramic table lamp, and wristwatch on a travertine plinth"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
