import React from 'react';
import { User } from 'firebase/auth';
import { ShoppingBag } from 'lucide-react';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  onOpenCart,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}) => {
  const firstName = user?.displayName ? user.displayName.split(' ')[0] : 'Account';

  return (
    <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E6E2D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-display text-xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B45309]"
        >
          Vespera Atelier
        </a>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
        >
          <a
            href="#collection"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Collection
          </a>
          <a
            href="#craftsmanship"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Craft
          </a>
          <a
            href="#orders"
            className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Orders
          </a>
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authLoading}
              aria-label={`Sign out ${firstName}`}
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {firstName} · Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Sign In
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-4 shrink-0">
          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="md:hidden py-2.5 px-2 text-sm font-medium text-[#57534E] hover:text-[#141413] whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authLoading}
              className="md:hidden py-2.5 px-2 text-sm font-medium text-[#57534E] hover:text-[#141413] whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          )}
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
  );
};
