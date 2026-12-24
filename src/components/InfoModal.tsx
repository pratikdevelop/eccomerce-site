import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type InfoSheetType = 'shipping' | 'returns' | 'privacy' | 'terms';

interface InfoModalProps {
  activeSheet: InfoSheetType | null;
  onClose: () => void;
}

const INFO_CONTENT: Record<
  InfoSheetType,
  { eyebrow: string; title: string; sections: { heading: string; body: string }[] }
> = {
  shipping: {
    eyebrow: 'Customer Care',
    title: 'Shipping & Delivery',
    sections: [
      {
        heading: 'Standard Delivery (4–6 business days)',
        body: 'Standard shipping fees and any free-shipping threshold appear clearly in your bag and at checkout.',
      },
      {
        heading: 'Express Delivery (1–2 business days)',
        body: 'Priority dispatch is available for $8.00 on qualifying orders over $150, or $18.00 for standard orders.',
      },
      {
        heading: 'Order Dispatch & Tracking',
        body: 'Every confirmed order receives an instant order number and downloadable receipt inside your Order History panel.',
      },
    ],
  },
  returns: {
    eyebrow: 'Customer Care',
    title: 'Returns & Warranty',
    sections: [
      {
        heading: '30-Day Return Window',
        body: 'Unused items in original packaging may be returned within 30 days of delivery. Check each product detail view for feed-specific return policies.',
      },
      {
        heading: 'Product Warranties',
        body: 'Manufacturer warranty terms supplied by your connected catalog API appear directly inside each product specification table.',
      },
      {
        heading: 'Exchanges & Reorders',
        body: 'Expand any order under Recent Orders to download your receipt or add previous items straight back into your bag.',
      },
    ],
  },
  privacy: {
    eyebrow: 'Legal',
    title: 'Privacy & Data',
    sections: [
      {
        heading: 'Account & Order Storage',
        body: 'When browsing as a guest, your bag, saved items, shipping address, and order history stay in local browser storage on your device. Signing in with a verified account syncs those records to your private account.',
      },
      {
        heading: 'Payment Details',
        body: 'Checkout currently runs in simulated mode. Full card numbers and CVCs are cleared immediately on submission and are never persisted—only the last four digits appear on receipts.',
      },
      {
        heading: 'Catalog API Credentials',
        body: 'Custom catalog API keys entered in API Source stay strictly in memory during your session and are never saved to browser storage or your database.',
      },
    ],
  },
  terms: {
    eyebrow: 'Legal',
    title: 'Terms of Service',
    sections: [
      {
        heading: 'Catalog Feed Accuracy',
        body: 'Pricing, stock counts, ratings, and product descriptions reflect the active REST catalog source configured in API Source. Replace the default demo feed with your production API prior to live launch.',
      },
      {
        heading: 'Simulated Checkout Notice',
        body: 'No live payment charges are processed while operating with placeholder catalog feeds. Connect a live payment provider before accepting real customer orders.',
      },
      {
        heading: 'Promotional Codes',
        body: 'Sample promo codes (VELORIE10, WELCOME15, FREESHIP) are evaluated locally and at order confirmation so you can verify discount and tax calculations.',
      },
    ],
  },
};

export const InfoModal: React.FC<InfoModalProps> = ({ activeSheet, onClose }) => {
  useEffect(() => {
    if (!activeSheet) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeSheet, onClose]);

  if (!activeSheet) return null;
  const content = INFO_CONTENT[activeSheet];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 backdrop-blur-xs p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={content.title}
        className="w-full max-w-lg bg-[#FAF9F6] border border-[#E6E2D8] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-white border-b border-[#E6E2D8] flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#57534E] font-medium mb-1">
              {content.eyebrow}
            </p>
            <h2 className="font-display text-2xl font-medium text-[#141413]">{content.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${content.title}`}
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {content.sections.map((section) => (
            <div key={section.heading} className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#141413]">{section.heading}</h3>
              <p className="text-sm text-[#57534E] leading-relaxed">{section.body}</p>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 bg-white border-t border-[#E6E2D8] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
