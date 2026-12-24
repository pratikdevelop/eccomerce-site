import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Menu, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { CURRENCY_LIST, CurrencyCode } from '../utils/currency';
import { AppPage, ParsedRoute } from '../utils/router';

interface HeaderProps {
  cartCount: number;
  wishlistCount: number;
  activePage: AppPage;
  isAdmin?: boolean;
  onNavigate: (route: ParsedRoute) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenApiConfig: () => void;
  onOpenAdmin?: () => void;
  user: User | null;
  authLoading: boolean;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onOpenAccount: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  wishlistCount,
  activePage,
  isAdmin = false,
  onNavigate,
  onOpenCart,
  onOpenWishlist,
  onOpenApiConfig,
  onOpenAdmin,
  user,
  authLoading,
  onOpenAuth,
  onOpenAccount,
  onSignOut,
}) => {
  const { currency, setCurrency } = useCurrency();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const firstName = user?.displayName
    ? user.displayName.split(' ')[0]
    : user?.email
    ? user.email.split('@')[0]
    : 'Account';

  const handleNavClick = (route: ParsedRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  const navLinkClass = (active: boolean) =>
    `transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'text-[#141413] font-semibold underline underline-offset-4'
        : 'hover:text-[#141413] hover:underline underline-offset-4'
    }`;

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E6E2D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick({ page: 'home' })}
            className="font-display text-xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B45309]"
          >
            Velorie
          </button>

          {/* Zone 2: Concise single-line multi-page navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            <button
              type="button"
              aria-current={activePage === 'home' ? 'page' : undefined}
              onClick={() => handleNavClick({ page: 'home' })}
              className={navLinkClass(activePage === 'home')}
            >
              Home
            </button>
            <button
              type="button"
              aria-current={activePage === 'shop' || activePage === 'product' ? 'page' : undefined}
              onClick={() => handleNavClick({ page: 'shop' })}
              className={navLinkClass(activePage === 'shop' || activePage === 'product')}
            >
              Shop
            </button>
            <button
              type="button"
              aria-current={activePage === 'about' ? 'page' : undefined}
              onClick={() => handleNavClick({ page: 'about' })}
              className={navLinkClass(activePage === 'about')}
            >
              About
            </button>
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={`Open saved items with ${wishlistCount} items`}
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Saved{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
            </button>
            <button
              type="button"
              aria-current={activePage === 'orders' ? 'page' : undefined}
              onClick={() => handleNavClick({ page: 'orders' })}
              className={navLinkClass(activePage === 'orders')}
            >
              Orders
            </button>
            <button
              type="button"
              aria-current={activePage === 'support' ? 'page' : undefined}
              onClick={() => handleNavClick({ page: 'support' })}
              className={navLinkClass(activePage === 'support')}
            >
              Support
            </button>
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 text-[#B45309] hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Admin</span>
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={onOpenAccount}
                disabled={authLoading}
                aria-label={`Open account for ${firstName}`}
                className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {firstName}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                disabled={authLoading}
                className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                Sign In
              </button>
            )}
          </nav>

          {/* Zone 3: Currency switcher + primary Bag action (+ mobile menu trigger) */}
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="header-currency" className="sr-only">
              Display currency
            </label>
            <select
              id="header-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="hidden sm:block px-2 py-2 bg-white border border-[#E6E2D8] rounded-lg text-xs font-mono-tabular font-medium text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
            >
              {CURRENCY_LIST.map((cfg) => (
                <option key={cfg.code} value={cfg.code}>
                  {cfg.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-10 h-10 rounded-lg border border-[#E6E2D8] bg-white flex items-center justify-center text-[#141413] cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>Bag</span>
              <span className="font-mono-tabular text-xs bg-white/15 px-1.5 py-0.5 rounded">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex justify-end bg-[#141413]/45 backdrop-blur-xs"
          role="presentation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            className="w-full max-w-xs h-full bg-[#FAF9F6] border-l border-[#E6E2D8] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-white border-b border-[#E6E2D8] flex items-center justify-between">
              <span className="font-display text-lg font-semibold text-[#141413]">Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 p-5 flex flex-col gap-1 text-sm font-medium text-[#141413] overflow-y-auto">
              <button
                type="button"
                onClick={() => handleNavClick({ page: 'home' })}
                className={`w-full text-left px-3 py-3 rounded-lg cursor-pointer ${
                  activePage === 'home' ? 'bg-[#F2EFE9] font-semibold' : 'hover:bg-[#F2EFE9]'
                }`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => handleNavClick({ page: 'shop' })}
                className={`w-full text-left px-3 py-3 rounded-lg cursor-pointer ${
                  activePage === 'shop' || activePage === 'product'
                    ? 'bg-[#F2EFE9] font-semibold'
                    : 'hover:bg-[#F2EFE9]'
                }`}
              >
                Shop Collection
              </button>
              <button
                type="button"
                onClick={() => handleNavClick({ page: 'about' })}
                className={`w-full text-left px-3 py-3 rounded-lg cursor-pointer ${
                  activePage === 'about' ? 'bg-[#F2EFE9] font-semibold' : 'hover:bg-[#F2EFE9]'
                }`}
              >
                About Velorie
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenWishlist();
                }}
                className="w-full text-left px-3 py-3 rounded-lg hover:bg-[#F2EFE9] cursor-pointer flex items-center justify-between"
              >
                <span>Saved Items</span>
                <span className="font-mono-tabular text-xs text-[#57534E]">{wishlistCount}</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick({ page: 'orders' })}
                className={`w-full text-left px-3 py-3 rounded-lg cursor-pointer ${
                  activePage === 'orders' ? 'bg-[#F2EFE9] font-semibold' : 'hover:bg-[#F2EFE9]'
                }`}
              >
                Orders &amp; Tracking
              </button>
              <button
                type="button"
                onClick={() => handleNavClick({ page: 'support' })}
                className={`w-full text-left px-3 py-3 rounded-lg cursor-pointer ${
                  activePage === 'support' ? 'bg-[#F2EFE9] font-semibold' : 'hover:bg-[#F2EFE9]'
                }`}
              >
                Support
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenApiConfig();
                }}
                className="w-full text-left px-3 py-3 rounded-lg hover:bg-[#F2EFE9] cursor-pointer"
              >
                API Source Settings
              </button>
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAdmin();
                  }}
                  className="w-full text-left px-3 py-3 rounded-lg hover:bg-[#F2EFE9] text-[#B45309] font-semibold cursor-pointer flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Store Admin Console</span>
                </button>
              )}
              <div className="px-3 pt-3 mt-2 border-t border-[#E6E2D8]">
                <label
                  htmlFor="mobile-currency"
                  className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1.5"
                >
                  Display Currency
                </label>
                <select
                  id="mobile-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 bg-white border border-[#E6E2D8] rounded-lg text-xs font-mono-tabular text-[#141413]"
                >
                  {CURRENCY_LIST.map((cfg) => (
                    <option key={cfg.code} value={cfg.code}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
              </div>
            </nav>

            <div className="p-5 bg-white border-t border-[#E6E2D8] space-y-2.5">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAccount();
                    }}
                    className="w-full py-2.5 px-4 bg-[#141413] text-white text-sm font-medium rounded-lg cursor-pointer"
                  >
                    My Account ({firstName})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full py-2.5 px-4 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('signin');
                    }}
                    className="w-full py-2.5 px-4 bg-[#141413] text-white text-sm font-medium rounded-lg cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('signup');
                    }}
                    className="w-full py-2.5 px-4 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg cursor-pointer"
                  >
                    Create Account
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
