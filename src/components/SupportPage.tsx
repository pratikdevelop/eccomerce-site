import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';

type SupportTab = 'shipping' | 'returns' | 'privacy' | 'terms';

interface SupportPageProps {
  initialTab?: SupportTab;
  onSelectTab?: (tab: SupportTab) => void;
}

const POLICIES: Record<SupportTab, { title: string; items: { heading: string; body: string }[] }> = {
  shipping: {
    title: 'Shipping & Delivery',
    items: [
      {
        heading: 'Standard Shipping',
        body: 'Standard shipping fees and any free-shipping threshold appear clearly in your bag and at checkout before you pay.',
      },
      {
        heading: 'Express Shipping',
        body: 'Select Express at checkout if you prefer priority handling. Applicable fees are calculated live in your order summary.',
      },
      {
        heading: 'Gift Notes',
        body: 'Add an optional gift message in your shopping bag or on the checkout page. Your note is saved with your order details and receipt.',
      },
    ],
  },
  returns: {
    title: 'Returns & Warranty',
    items: [
      {
        heading: 'Return & Cancellation Requests',
        body: 'Open any order in Order History to request a cancellation before dispatch or submit a return request. Item-specific policies appear on each product page.',
      },
      {
        heading: 'Product Warranties',
        body: 'Warranty coverage varies by item and product feed. Check the specifications table on each product page for exact terms.',
      },
      {
        heading: 'Refund Updates',
        body: 'Once a return or cancellation is reviewed, updates appear directly inside your Order History view.',
      },
    ],
  },
  privacy: {
    title: 'Privacy & Data',
    items: [
      {
        heading: 'Account & Order Isolation',
        body: 'Signed-in addresses, bags, saved items, and orders are scoped to your account ID under database security rules.',
      },
      {
        heading: 'Payment Security',
        body: 'Razorpay secret keys stay on the server. Payment signatures are verified server-side. Full card numbers and CVCs are never stored.',
      },
      {
        heading: 'Local Guest Mode',
        body: 'When browsing as a guest, your bag, gift notes, saved items, and recent views stay in your browser until you sign in.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    items: [
      {
        heading: 'Demo Catalog Mode',
        body: 'While connected to a demo REST feed, product prices, descriptions, and stock counts are sample data until your live catalog is connected.',
      },
      {
        heading: 'Totals & Taxes',
        body: 'Order totals, promo codes, shipping fees, and estimated tax (8.25%) are shown clearly at checkout before order confirmation.',
      },
    ],
  },
};

export const SupportPage: React.FC<SupportPageProps> = ({
  initialTab = 'shipping',
  onSelectTab,
}) => {
  const [activeTab, setActiveTab] = useState<SupportTab>(initialTab);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleTab = (tab: SupportTab) => {
    setActiveTab(tab);
    onSelectTab?.(tab);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
    setSubmitted(true);
    setContactName('');
    setContactEmail('');
    setContactMessage('');
  };

  const policy = POLICIES[activeTab];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="pb-8 mb-8 border-b border-[#E6E2D8]">
        <p className="text-xs uppercase tracking-widest text-[#B45309] font-medium mb-2">
          Customer Care
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight">
          Support &amp; Policies
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div
            role="tablist"
            aria-label="Policy sections"
            className="flex items-center gap-1.5 p-1 bg-[#F2EFE9] rounded-lg overflow-x-auto"
          >
            {(
              [
                { id: 'shipping', label: 'Shipping' },
                { id: 'returns', label: 'Returns' },
                { id: 'privacy', label: 'Privacy' },
                { id: 'terms', label: 'Terms' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => handleTab(tab.id)}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57534E] hover:text-[#141413]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-2xl font-medium text-[#141413]">{policy.title}</h2>
            <div className="space-y-5">
              {policy.items.map((item) => (
                <div key={item.heading} className="border-t border-[#E6E2D8] pt-4 first:border-t-0 first:pt-0">
                  <h3 className="text-sm font-semibold text-[#141413] mb-1.5">{item.heading}</h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#141413] mb-1">
              Contact Velorie
            </h2>
            <p className="text-xs text-[#57534E]">
              Have a question about an item or order? Send us a note.
            </p>
          </div>

          <div className="space-y-2.5 text-xs text-[#57534E] pb-4 border-b border-[#E6E2D8]">
            <p className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <span>care@velorie.example</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <span>Support hours — to be added</span>
            </p>
            <p className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <span>Location — to be added</span>
            </p>
          </div>

          {submitted ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 space-y-2">
              <p className="inline-flex items-center gap-2 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Message saved</span>
              </p>
              <p>Thanks for your note. Connect a form handler or email service before launch so messages reach your team.</p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="text-[#141413] font-medium underline cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="support-name" className="block text-xs font-medium text-[#141413] mb-1">
                  Your Name
                </label>
                <input
                  id="support-name"
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label htmlFor="support-email" className="block text-xs font-medium text-[#141413] mb-1">
                  Email Address
                </label>
                <input
                  id="support-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="aarav@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label htmlFor="support-message" className="block text-xs font-medium text-[#141413] mb-1">
                  Message
                </label>
                <textarea
                  id="support-message"
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we help with your order?"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413] resize-y"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
              >
                Send Message
              </button>
            </form>
          )}
        </aside>
      </div>
    </section>
  );
};
