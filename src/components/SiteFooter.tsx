import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Check } from 'lucide-react';
import { ParsedRoute } from '../utils/router';
import { loadNewsletterEmail, saveNewsletterEmail } from '../utils/storage';

interface SiteFooterProps {
  user: User | null;
  onNavigate: (route: ParsedRoute) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onOpenAccount: () => void;
  onOpenWishlist: () => void;
  onOpenApiConfig: () => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  user,
  onNavigate,
  onOpenAuth,
  onOpenAccount,
  onOpenWishlist,
  onOpenApiConfig,
}) => {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() => loadNewsletterEmail());
  const [newsletterError, setNewsletterError] = useState<string | null>(null);

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Enter a valid email address.');
      return;
    }
    setNewsletterError(null);
    saveNewsletterEmail(trimmed);
    setSubscribedEmail(trimmed.toLowerCase());
    setNewsletterEmail('');
  };

  return (
    <footer className="border-t border-[#E6E2D8] bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              className="font-display text-xl font-semibold text-[#141413] cursor-pointer"
            >
              Velorie
            </button>
            <p className="text-sm text-[#57534E] leading-relaxed max-w-sm">
              Thoughtful essentials for home, beauty, fragrance, kitchen, and daily wear. Easy browsing and clear checkout.
            </p>

            {subscribedEmail ? (
              <p className="inline-flex items-center gap-2 text-xs text-emerald-700 font-medium pt-1">
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Saved locally for updates ({subscribedEmail}).</span>
              </p>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="max-w-sm pt-1" noValidate>
                <label
                  htmlFor="footer-newsletter"
                  className="block text-xs font-medium text-[#141413] mb-1.5"
                >
                  Newsletter &amp; New Releases
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="footer-newsletter"
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-[#292926] cursor-pointer whitespace-nowrap"
                  >
                    Subscribe
                  </button>
                </div>
                {newsletterError && (
                  <p className="text-xs text-red-700 mt-1">{newsletterError}</p>
                )}
              </form>
            )}
          </div>

          <div className="md:col-span-2 space-y-3 text-sm">
            <p className="text-xs uppercase tracking-wider font-semibold text-[#141413]">Store</p>
            <ul className="space-y-2 text-[#57534E]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'home' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'shop' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Shop Collection
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'about' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  About Velorie
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenApiConfig}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  API Source
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3 text-sm">
            <p className="text-xs uppercase tracking-wider font-semibold text-[#141413]">Account</p>
            <ul className="space-y-2 text-[#57534E]">
              <li>
                {user ? (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    My Account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    Sign In
                  </button>
                )}
              </li>
              {!user && (
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    Create Account
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={onOpenWishlist}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Saved Items
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'orders' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Orders &amp; Tracking
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <p className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
              Support &amp; Policies
            </p>
            <ul className="space-y-2 text-[#57534E]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'support', supportTab: 'shipping' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Shipping &amp; Delivery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'support', supportTab: 'returns' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Returns &amp; Warranty
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'support', supportTab: 'privacy' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Privacy &amp; Data
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'support', supportTab: 'terms' })}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E6E2D8] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <p>© {new Date().getFullYear()} Velorie. All rights reserved.</p>
          <p>Demo catalog active · Ready for live product feed</p>
        </div>
      </div>
    </footer>
  );
};
