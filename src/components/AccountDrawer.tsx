import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Heart,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { SavedShippingInfo } from '../utils/storage';

interface AccountDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isVerifiedUser?: boolean;
  isAdmin?: boolean;
  addresses: SavedShippingInfo[];
  ordersCount: number;
  wishlistCount: number;
  onSaveAddress: (info: SavedShippingInfo, setAsDefault: boolean) => Promise<void>;
  onDeleteAddress: (addressId: string) => Promise<void>;
  onSetDefaultAddress: (addressId: string) => Promise<void>;
  onOpenWishlist: () => void;
  onOpenAdmin?: () => void;
  onJumpToOrders: () => void;
  onSignOut: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  busy: boolean;
}

const EMPTY_FORM: SavedShippingInfo = {
  id: '',
  label: 'Home',
  customerName: '',
  customerEmail: '',
  phone: '',
  shippingAddress: '',
  city: '',
  postalCode: '',
  isDefault: false,
};

export const AccountDrawer: React.FC<AccountDrawerProps> = ({
  isOpen,
  onClose,
  user,
  isVerifiedUser,
  isAdmin = false,
  addresses,
  ordersCount,
  wishlistCount,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
  onOpenWishlist,
  onOpenAdmin,
  onJumpToOrders,
  onSignOut,
  onResendVerification,
  onRefreshVerification,
  busy,
}) => {
  const [showEditor, setShowEditor] = useState(false);
  const [addressForm, setAddressForm] = useState<SavedShippingInfo>(EMPTY_FORM);
  const [makeDefault, setMakeDefault] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressSaved, setAddressSaved] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShowEditor(addresses.length === 0);
      setAddressForm({
        ...EMPTY_FORM,
        customerName: user?.displayName || '',
        customerEmail: user?.email || '',
      });
      setMakeDefault(addresses.length === 0);
      setAddressSaved(false);
      setAddressError(null);
    }
  }, [isOpen, addresses.length, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const displayName = user.displayName || user.email?.split('@')[0] || 'Member';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleStartNew = () => {
    setAddressForm({
      ...EMPTY_FORM,
      label: 'Office',
      customerName: user.displayName || '',
      customerEmail: user.email || '',
    });
    setMakeDefault(addresses.length === 0);
    setAddressError(null);
    setAddressSaved(false);
    setShowEditor(true);
  };

  const handleStartEdit = (addr: SavedShippingInfo) => {
    setAddressForm({
      ...addr,
      label: addr.label || 'Saved Address',
    });
    setMakeDefault(Boolean(addr.isDefault));
    setAddressError(null);
    setAddressSaved(false);
    setShowEditor(true);
  };

  const handleSubmitAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddressError(null);
    if (addressForm.customerName.trim().length < 2) {
      setAddressError('Enter your full name.');
      return;
    }
    if (addressForm.shippingAddress.trim().length < 4) {
      setAddressError('Enter a complete street address.');
      return;
    }
    if (addressForm.city.trim().length < 2 || addressForm.postalCode.trim().length < 2) {
      setAddressError('Enter your city and postal code.');
      return;
    }

    setSavingAddress(true);
    try {
      const nextId =
        addressForm.id?.trim() ||
        (addresses.length === 0 ? 'default' : `addr-${Date.now().toString(36)}`);
      await onSaveAddress(
        {
          id: nextId,
          label: (addressForm.label || 'Home').trim().slice(0, 40),
          isDefault: makeDefault || addresses.length === 0,
          customerName: addressForm.customerName.trim(),
          customerEmail: addressForm.customerEmail.trim() || user.email || '',
          phone: (addressForm.phone || '').trim(),
          shippingAddress: addressForm.shippingAddress.trim(),
          city: addressForm.city.trim(),
          postalCode: addressForm.postalCode.trim(),
        },
        makeDefault || addresses.length === 0
      );
      setAddressSaved(true);
      setShowEditor(false);
      window.setTimeout(() => setAddressSaved(false), 2000);
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSavingAddress(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/45 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Account profile"
        className="w-full max-w-md h-full bg-[#FAF9F6] border-l border-[#E6E2D8] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-white border-b border-[#E6E2D8] flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-medium text-[#141413]">My Account</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account panel"
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Profile Card */}
          <div className="p-4 bg-white border border-[#E6E2D8] rounded-xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[#141413] text-white font-display text-base font-medium flex items-center justify-center shrink-0">
              {initials || 'VA'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#141413] truncate">{displayName}</p>
              <p className="text-xs text-[#57534E] truncate">{user.email}</p>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium">
                {(isVerifiedUser ?? user.emailVerified) ? (
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified · Cloud sync active
                  </span>
                ) : (
                  <span className="text-[#B45309]">Email unverified · Local mode</span>
                )}
              </p>
            </div>
          </div>

          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="w-full p-3.5 bg-[#141413] text-white rounded-xl text-xs font-medium flex items-center justify-center gap-2 hover:bg-[#292926] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>Open Store Admin Console</span>
            </button>
          )}

          {!(isVerifiedUser ?? user.emailVerified) && (
            <div className="p-4 bg-[#F2EFE9] border border-[#E6E2D8] rounded-xl space-y-3 text-xs text-[#141413]">
              <p className="leading-relaxed">
                Verify your email address to sync your bag, saved items, address book, and orders across devices.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void onResendVerification()}
                  disabled={busy}
                  className="px-3 py-1.5 bg-[#141413] text-white rounded-md font-medium cursor-pointer disabled:opacity-50"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={() => void onRefreshVerification()}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E6E2D8] rounded-md font-medium cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>I&apos;ve Verified</span>
                </button>
              </div>
            </div>
          )}

          {/* Quick Account Links */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onJumpToOrders();
              }}
              className="p-4 bg-white border border-[#E6E2D8] rounded-xl text-left hover:bg-[#F2EFE9] transition-colors cursor-pointer"
            >
              <Package className="w-4 h-4 text-[#57534E] mb-2" aria-hidden="true" />
              <p className="font-mono-tabular text-lg font-semibold text-[#141413]">{ordersCount}</p>
              <p className="text-xs text-[#57534E]">Order History</p>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWishlist();
              }}
              className="p-4 bg-white border border-[#E6E2D8] rounded-xl text-left hover:bg-[#F2EFE9] transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4 text-[#57534E] mb-2" aria-hidden="true" />
              <p className="font-mono-tabular text-lg font-semibold text-[#141413]">
                {wishlistCount}
              </p>
              <p className="text-xs text-[#57534E]">Saved Items</p>
            </button>
          </div>

          {/* Multi-Address Book */}
          <div className="p-5 bg-white border border-[#E6E2D8] rounded-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Address Book ({addresses.length})</span>
              </div>
              {!showEditor && (
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add New</span>
                </button>
              )}
            </div>

            {addressSaved && (
              <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Address book updated.</span>
              </p>
            )}

            {addresses.length > 0 && (
              <ul className="space-y-2.5">
                {addresses.map((addr) => {
                  const id = addr.id || 'default';
                  return (
                    <li
                      key={id}
                      className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                        addr.isDefault
                          ? 'bg-[#FAF9F6] border-[#141413]/40'
                          : 'bg-white border-[#E6E2D8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#141413]">
                            {addr.label || 'Saved Address'}
                          </span>
                          {addr.isDefault && (
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#B45309]">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(addr)}
                            aria-label={`Edit ${addr.label || 'address'}`}
                            className="p-1 text-[#57534E] hover:text-[#141413] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteAddress(id)}
                            aria-label={`Delete ${addr.label || 'address'}`}
                            className="p-1 text-[#57534E] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[#141413]">{addr.customerName}</p>
                      <p className="text-[#57534E]">
                        {addr.shippingAddress}, {addr.city} {addr.postalCode}
                      </p>
                      {addr.phone && <p className="text-[#57534E]">{addr.phone}</p>}
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => void onSetDefaultAddress(id)}
                          className="text-[11px] font-medium text-[#B45309] hover:underline pt-1 cursor-pointer"
                        >
                          Set as default
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {showEditor && (
              <form
                onSubmit={(e) => void handleSubmitAddress(e)}
                className="space-y-3 pt-3 border-t border-[#E6E2D8]"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#141413]">
                    {addressForm.id ? 'Edit Address' : 'New Shipping Address'}
                  </p>
                  {addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowEditor(false)}
                      className="text-xs text-[#57534E] hover:text-[#141413] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {addressError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {addressError}
                  </p>
                )}

                <div>
                  <label htmlFor="acct-label" className="block text-xs font-medium text-[#141413] mb-1">
                    Label
                  </label>
                  <input
                    id="acct-label"
                    type="text"
                    value={addressForm.label ?? ''}
                    onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })}
                    placeholder="Home, Office, Studio..."
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="acct-name" className="block text-xs font-medium text-[#141413] mb-1">
                    Full Name
                  </label>
                  <input
                    id="acct-name"
                    type="text"
                    value={addressForm.customerName}
                    onChange={(e) => setAddressForm({ ...addressForm, customerName: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="acct-phone" className="block text-xs font-medium text-[#141413] mb-1">
                    Phone
                  </label>
                  <input
                    id="acct-phone"
                    type="tel"
                    value={addressForm.phone ?? ''}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    placeholder="(212) 555-0192"
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label htmlFor="acct-street" className="block text-xs font-medium text-[#141413] mb-1">
                    Street Address
                  </label>
                  <input
                    id="acct-street"
                    type="text"
                    value={addressForm.shippingAddress}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, shippingAddress: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="acct-city" className="block text-xs font-medium text-[#141413] mb-1">
                      City
                    </label>
                    <input
                      id="acct-city"
                      type="text"
                      value={addressForm.city}
                      onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                  <div>
                    <label htmlFor="acct-postal" className="block text-xs font-medium text-[#141413] mb-1">
                      Postal Code
                    </label>
                    <input
                      id="acct-postal"
                      type="text"
                      value={addressForm.postalCode}
                      onChange={(e) =>
                        setAddressForm({ ...addressForm, postalCode: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#57534E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={makeDefault}
                    onChange={(e) => setMakeDefault(e.target.checked)}
                    className="w-4 h-4 accent-[#141413] rounded"
                  />
                  <span>Use as default checkout address</span>
                </label>

                <button
                  type="submit"
                  disabled={savingAddress}
                  className="w-full py-2.5 px-4 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-[#292926] transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{savingAddress ? 'Saving...' : 'Save Address'}</span>
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="p-6 bg-white border-t border-[#E6E2D8]">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void onSignOut();
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
