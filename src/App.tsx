import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { AboutPage } from './components/AboutPage';
import { AccountDrawer } from './components/AccountDrawer';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { ApiConfigModal } from './components/ApiConfigModal';
import { AuthModal, AuthModalMode } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CheckoutPage } from './components/CheckoutPage';
import { CompareModal } from './components/CompareModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { OrdersPage } from './components/OrdersPage';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { ProductPage } from './components/ProductPage';
import { SiteFooter } from './components/SiteFooter';
import { SupportPage } from './components/SupportPage';
import { WishlistDrawer } from './components/WishlistDrawer';
import { CurrencyProvider } from './context/CurrencyContext';
import { auth, googleProvider } from './firebase';
import { fetchProductsFromApi } from './services/catalogApi';
import {
  addRemoteProductReview,
  addRemoteWishlistItem,
  deletePromoCodeAdmin,
  deleteRemoteAddress,
  deleteRemoteCartItem,
  deleteRemoteProductReview,
  ensureUserProfile,
  loadApiPreference,
  loadRemoteAddress,
  PlacedOrder,
  placeOrderInFirestore,
  ProductReviewRecord,
  removeRemoteWishlistItem,
  requestOrderReturnOrCancel,
  saveApiPreference,
  saveRemoteAddress,
  subscribeToAddresses,
  subscribeToAllOrdersAdmin,
  subscribeToCartItems,
  subscribeToOrders,
  subscribeToPromoCodes,
  subscribeToWishlist,
  updateOrderFulfillmentAdmin,
  upsertPromoCodeAdmin,
  upsertRemoteCartItem,
} from './services/storefrontDb';
import {
  addCartItem,
  calculateCartTotals,
  CartItem,
  CheckoutFormData,
  CustomPromoCode,
  extractCardLast4,
  generateOrderNumber,
  mergeGuestAndRemoteCart,
  mergeGuestAndRemoteWishlist,
  updateCartItemQuantity,
  WishlistItem,
} from './utils/cart';
import { ADMIN_EMAIL, FulfillmentStatus, isAdminEmail } from './utils/constants';
import {
  ApiConfig,
  DEFAULT_API_CONFIG,
  DEMO_FALLBACK_PRODUCTS,
  extractBrands,
  extractCategories,
  filterAndSortProducts,
  getCategoryCounts,
  getRelatedProducts,
  Product,
  SortOption,
} from './utils/catalog';
import { loadRazorpayScript, RazorpaySuccessResponse } from './utils/razorpay';
import { buildPath, ParsedRoute, parseRoute } from './utils/router';
import { applyPageMeta, DEFAULT_DESCRIPTION, DEFAULT_TITLE } from './utils/seo';
import {
  GuestProductReview,
  loadAddressBook,
  loadGuestCart,
  loadGuestGiftMessage,
  loadGuestOrders,
  loadGuestReviews,
  loadGuestWishlist,
  loadRecentlyViewedIds,
  loadSavedShipping,
  loadStoredApiPreference,
  saveAddressBook,
  SavedShippingInfo,
  saveGuestCart,
  saveGuestGiftMessage,
  saveGuestOrders,
  saveGuestReviews,
  saveGuestWishlist,
  saveLocalShipping,
  saveRecentlyViewedIds,
  saveStoredApiPreference,
} from './utils/storage';

interface ToastState {
  message: string;
  undo?: () => void;
}

function getActiveSourceLabel(config: ApiConfig, isUsingDemo: boolean): string {
  if (isUsingDemo) return 'Demo Catalog';
  if (config.preset === 'dummyjson') return 'DummyJSON Curated';
  if (config.preset === 'fakestore') return 'FakeStoreAPI';
  try {
    return new URL(config.endpointUrl).hostname;
  } catch {
    return 'Custom API';
  }
}

function StorefrontContent() {
  const [user, setUser] = useState<User | null>(null);
  const [verifiedUid, setVerifiedUid] = useState<string | null>(null);
  const [profileReadyUid, setProfileReadyUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [razorpayWebhookConfigured, setRazorpayWebhookConfigured] = useState(false);

  const [route, setRoute] = useState<ParsedRoute>(() => {
    const initial = parseRoute(window.location.pathname, window.location.search);
    return initial;
  });
  const [checkoutPromoCode, setCheckoutPromoCode] = useState('');
  const [giftMessage, setGiftMessage] = useState<string>(() => loadGuestGiftMessage());

  const [apiConfig, setApiConfig] = useState<ApiConfig>(() => {
    const stored = loadStoredApiPreference();
    if (!stored) return DEFAULT_API_CONFIG;
    return {
      ...DEFAULT_API_CONFIG,
      preset: stored.preset,
      endpointUrl: stored.endpointUrl,
      headerType: stored.headerType,
      useProxy: stored.useProxy,
    };
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [usingDemoCatalog, setUsingDemoCatalog] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState(() => route.category ?? 'all');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [searchQuery, setSearchQuery] = useState(() => route.searchQuery ?? '');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>(() => loadGuestCart());
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>(() => loadGuestWishlist());
  const [orders, setOrders] = useState<PlacedOrder[]>(() => loadGuestOrders());
  const [adminOrders, setAdminOrders] = useState<PlacedOrder[]>([]);
  const [customPromos, setCustomPromos] = useState<CustomPromoCode[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    loadRecentlyViewedIds()
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [guestReviewsRaw, setGuestReviewsRaw] = useState<GuestProductReview[]>(() =>
    loadGuestReviews()
  );
  const [trackedOrderState, setTrackedOrderState] = useState<{
    order: PlacedOrder;
    lineItems: CartItem[];
  } | null>(null);
  const [addressBook, setAddressBook] = useState<SavedShippingInfo[]>(() => loadAddressBook());
  const [savedShipping, setSavedShipping] = useState<SavedShippingInfo | null>(() => {
    const book = loadAddressBook();
    return book.find((a) => a.isDefault) ?? book[0] ?? loadSavedShipping();
  });

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const guestCartRef = useRef<CartItem[]>(cartItems);
  const guestWishlistRef = useRef<WishlistItem[]>(wishlistItems);
  const hasMergedCartRef = useRef<string | null>(null);
  const hasMergedWishRef = useRef<string | null>(null);

  const isVerifiedUser = Boolean(user && verifiedUid === user.uid);
  const isCloudReady = Boolean(isVerifiedUser && user && profileReadyUid === user.uid);
  const isAdmin = Boolean(isCloudReady && isAdminEmail(user?.email));

  const showToast = useCallback((message: string, undo?: () => void) => {
    setToast({ message, undo });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (route.page === 'product') return;
    if (route.page === 'shop') {
      applyPageMeta({
        title: 'Shop All Products — Velorie',
        description:
          'Browse all Velorie products across beauty, fragrance, furniture, home decor, kitchen tools, watches, and sunglasses with live search and filters.',
        path: '/shop',
      });
      return;
    }
    if (route.page === 'about') {
      applyPageMeta({
        title: 'About Velorie — Our Story',
        description:
          'Learn more about Velorie, our curated lifestyle categories, flexible catalog setup, saved accounts, and simple checkout options for every order.',
        path: '/about',
      });
      return;
    }
    if (route.page === 'support') {
      applyPageMeta({
        title: 'Support & Policies — Velorie',
        description:
          'Read Velorie shipping, returns, privacy, and terms policies. Send a message if you have a question about a product, gift note, or recent order.',
        path: '/support',
      });
      return;
    }
    if (route.page === 'orders') {
      applyPageMeta({
        title: 'Order History — Velorie',
        description:
          'Review your Velorie order history, track shipment stages, download receipts, or request cancellations and returns directly from your account.',
        path: '/orders',
      });
      return;
    }
    if (route.page === 'checkout') {
      applyPageMeta({
        title: 'Checkout — Velorie',
        description:
          'Complete your Velorie order with clear shipping, promo codes, gift messages, and your choice of Razorpay, card checkout, or cash on delivery.',
        path: '/checkout',
      });
      return;
    }
    applyPageMeta({
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      path: '/',
    });
  }, [route.page]);

  // Check Express server health & configured integrations
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            serverKeyConfigured?: boolean;
            razorpayConfigured?: boolean;
            razorpayWebhookConfigured?: boolean;
          } | null
        ) => {
          if (!active || !data) return;
          if (data.serverKeyConfigured) setServerKeyConfigured(true);
          setRazorpayConfigured(Boolean(data.razorpayConfigured));
          setRazorpayWebhookConfigured(Boolean(data.razorpayWebhookConfigured));
        }
      )
      .catch(() => {
        // Ignore when running purely static
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveGuestGiftMessage(giftMessage);
  }, [giftMessage]);

  useEffect(() => {
    saveGuestReviews(guestReviewsRaw);
  }, [guestReviewsRaw]);

  useEffect(() => {
    saveRecentlyViewedIds(recentlyViewedIds);
  }, [recentlyViewedIds]);

  useEffect(() => {
    if (!isCloudReady) {
      saveAddressBook(addressBook);
    }
  }, [addressBook, isCloudReady]);

  // Subscribe to public custom promo codes catalog
  useEffect(() => {
    const unsubPromos = subscribeToPromoCodes((promos) => setCustomPromos(promos));
    return () => unsubPromos();
  }, []);

  // Persist locally when signed out or email is not yet verified
  useEffect(() => {
    if (!isVerifiedUser) {
      guestCartRef.current = cartItems;
      saveGuestCart(cartItems);
    }
  }, [cartItems, isVerifiedUser]);

  useEffect(() => {
    if (!isVerifiedUser) {
      guestWishlistRef.current = wishlistItems;
      saveGuestWishlist(wishlistItems);
    }
  }, [wishlistItems, isVerifiedUser]);

  useEffect(() => {
    if (!isVerifiedUser) {
      saveGuestOrders(orders);
    }
  }, [orders, isVerifiedUser]);

  if (firestoreError) {
    throw firestoreError;
  }

  // Helper: confirm the ID token JWT itself carries email_verified === true
  const syncVerifiedSession = useCallback(async (targetUser: User, forceRefresh = false) => {
    let tokenResult = await targetUser.getIdTokenResult(forceRefresh);
    let claimVerified = tokenResult.claims.email_verified === true;

    // If the User record says verified but the cached JWT claim is stale, force refresh once
    if (!claimVerified && targetUser.emailVerified && !forceRefresh) {
      tokenResult = await targetUser.getIdTokenResult(true);
      claimVerified = tokenResult.claims.email_verified === true;
    }

    if (!claimVerified) {
      setVerifiedUid(null);
      setProfileReadyUid(null);
      return false;
    }

    setVerifiedUid(targetUser.uid);
    await ensureUserProfile(targetUser);
    setProfileReadyUid(targetUser.uid);

    const [savedPref, remoteAddr] = await Promise.all([
      loadApiPreference(targetUser.uid),
      loadRemoteAddress(targetUser.uid),
    ]);
    if (savedPref && savedPref.endpointUrl) {
      setApiConfig((prev) => ({
        ...prev,
        preset: savedPref.preset,
        endpointUrl: savedPref.endpointUrl,
        headerType: savedPref.headerType,
        useProxy: savedPref.useProxy,
      }));
    }
    if (remoteAddr) {
      setSavedShipping(remoteAddr);
    }
    return true;
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          if (nextUser.emailVerified) {
            const ok = await syncVerifiedSession(nextUser, false);
            if (!ok) {
              setAuthNotice('Please refresh verification status to enable cloud sync.');
            }
          } else {
            setVerifiedUid(null);
            setProfileReadyUid(null);
            hasMergedCartRef.current = null;
            hasMergedWishRef.current = null;
          }
        } catch (err) {
          setFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setVerifiedUid(null);
        setProfileReadyUid(null);
        hasMergedCartRef.current = null;
        hasMergedWishRef.current = null;
      }
    });
    return () => unsubscribe();
  }, [syncVerifiedSession]);

  // Firestore real-time listeners (only after ID token claim & user profile are ready)
  useEffect(() => {
    if (!authReady || !user || !isCloudReady) return;

    const unsubCart = subscribeToCartItems(
      user.uid,
      async (remoteItems) => {
        if (hasMergedCartRef.current !== user.uid) {
          hasMergedCartRef.current = user.uid;
          const pendingGuest = guestCartRef.current;
          if (pendingGuest.length > 0) {
            const merged = mergeGuestAndRemoteCart(pendingGuest, remoteItems);
            guestCartRef.current = [];
            saveGuestCart([]);
            setCartItems(merged);
            try {
              await Promise.all(merged.map((item) => upsertRemoteCartItem(user.uid, item)));
            } catch (err) {
              setFirestoreError(err instanceof Error ? err : new Error(String(err)));
            }
            return;
          }
        }
        setCartItems(remoteItems);
      },
      (err) => setFirestoreError(err)
    );

    const unsubWishlist = subscribeToWishlist(
      user.uid,
      async (remoteWish) => {
        if (hasMergedWishRef.current !== user.uid) {
          hasMergedWishRef.current = user.uid;
          const pendingWish = guestWishlistRef.current;
          if (pendingWish.length > 0) {
            const merged = mergeGuestAndRemoteWishlist(pendingWish, remoteWish);
            guestWishlistRef.current = [];
            saveGuestWishlist([]);
            setWishlistItems(merged);
            const remoteIds = new Set(remoteWish.map((i) => i.productId));
            const toCreate = merged.filter((i) => !remoteIds.has(i.productId));
            try {
              await Promise.all(toCreate.map((item) => addRemoteWishlistItem(user.uid, item)));
            } catch (err) {
              setFirestoreError(err instanceof Error ? err : new Error(String(err)));
            }
            return;
          }
        }
        setWishlistItems(remoteWish);
      },
      (err) => setFirestoreError(err)
    );

    const unsubOrders = subscribeToOrders(
      user.uid,
      (remoteOrders) => setOrders(remoteOrders),
      (err) => setFirestoreError(err)
    );

    const unsubAddresses = subscribeToAddresses(
      user.uid,
      (remoteAddresses) => {
        if (remoteAddresses.length > 0) {
          setAddressBook(remoteAddresses);
          const def = remoteAddresses.find((a) => a.isDefault) ?? remoteAddresses[0];
          setSavedShipping(def);
        }
      }
    );

    const unsubAdminOrders = isAdmin
      ? subscribeToAllOrdersAdmin(
          (rows) => setAdminOrders(rows),
          () => setAdminOrders([])
        )
      : () => {};

    return () => {
      unsubCart();
      unsubWishlist();
      unsubOrders();
      unsubAddresses();
      unsubAdminOrders();
    };
  }, [authReady, user, isCloudReady, isAdmin]);

  // Keep History API popstate in sync with React route state
  useEffect(() => {
    const handlePopState = () => {
      const next = parseRoute(window.location.pathname, window.location.search);
      setRoute(next);
      if (next.page === 'shop') {
        setSelectedCategory(next.category ?? 'all');
        if (typeof next.searchQuery === 'string') {
          setSearchQuery(next.searchQuery);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextRoute: ParsedRoute, options?: { replace?: boolean }) => {
    setRoute(nextRoute);
    if (nextRoute.page === 'shop') {
      if (nextRoute.category !== undefined) {
        setSelectedCategory(nextRoute.category || 'all');
      }
      if (nextRoute.searchQuery !== undefined) {
        setSearchQuery(nextRoute.searchQuery);
      }
    }
    const targetPath = buildPath(nextRoute);
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (targetPath !== currentPath) {
      if (options?.replace) {
        window.history.replaceState({}, '', targetPath);
      } else {
        window.history.pushState({}, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load products whenever apiConfig changes
  const loadCatalog = useCallback(async (configToLoad: ApiConfig, signal?: AbortSignal) => {
    setLoadingProducts(true);
    setFetchError(null);
    setUsingDemoCatalog(false);
    try {
      const items = await fetchProductsFromApi(configToLoad, signal);
      setProducts(items);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setProducts([]);
      setFetchError(err instanceof Error ? err.message : 'Unable to reach product API.');
    } finally {
      if (!signal?.aborted) setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCatalog(apiConfig, controller.signal);
    return () => controller.abort();
  }, [apiConfig, loadCatalog]);

  const handleInspectProduct = useCallback(
    (product: Product | null) => {
      if (product) {
        setRecentlyViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 8));
        navigate({ page: 'product', productId: product.id });
      } else {
        navigate({ page: 'shop' });
      }
    },
    [navigate]
  );

  // Record recently viewed when landing directly on /product/:id
  useEffect(() => {
    if (route.page === 'product' && route.productId && products.some((p) => p.id === route.productId)) {
      const targetId = route.productId;
      setRecentlyViewedIds((prev) =>
        prev[0] === targetId ? prev : [targetId, ...prev.filter((id) => id !== targetId)].slice(0, 8)
      );
    }
  }, [route.page, route.productId, products]);

  const handleOpenAuth = useCallback((mode: AuthModalMode = 'signin') => {
    setAuthModalMode(mode);
    setIsAuthOpen(true);
  }, []);

  const handleApplyApiConfig = async (nextConfig: ApiConfig) => {
    setSelectedCategory('all');
    setSelectedBrand('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating(0);
    setInStockOnly(false);
    setOnSaleOnly(false);
    setApiConfig(nextConfig);
    saveStoredApiPreference(nextConfig);
    if (user && isCloudReady) {
      try {
        await saveApiPreference(user.uid, nextConfig);
      } catch (err) {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    }
    showToast('Catalog feed updated');
  };

  const handleLoadDemoCatalog = () => {
    setFetchError(null);
    setUsingDemoCatalog(true);
    setSelectedCategory('all');
    setSelectedBrand('all');
    setSearchQuery('');
    setProducts(DEMO_FALLBACK_PRODUCTS);
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      if (!cred.user.emailVerified) {
        setAuthNotice('Verify your email address to enable cloud sync across devices.');
      } else {
        await syncVerifiedSession(cred.user, true);
        showToast('Welcome back');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (name: string, email: string, password: string) => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user);
      setVerifiedUid(null);
      setProfileReadyUid(null);
      setUser(cred.user);
      setAuthNotice(`Account created! We sent a verification link to ${email}.`);
      showToast('Verification email sent');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      showToast(`Verification email sent to ${auth.currentUser.email}`);
    } catch (err) {
      setAuthNotice(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setAuthBusy(true);
    try {
      await reload(auth.currentUser);
      const refreshed = auth.currentUser;
      if (!refreshed) return;
      if (refreshed.emailVerified) {
        // Force-refresh ID token JWT so Firestore rules receive email_verified: true
        const synced = await syncVerifiedSession(refreshed, true);
        if (synced) {
          setAuthNotice(null);
          showToast('Email verified — cloud sync enabled');
        } else {
          setAuthNotice('Verification is still propagating. Please try again in a few seconds.');
        }
      } else {
        showToast('Still unverified — check your inbox and try again');
      }
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? `Could not sync account yet: ${err.message}`
          : 'Could not verify email status. Please try again.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setVerifiedUid(null);
      setProfileReadyUid(null);
      setAuthNotice(null);
      setCartItems(loadGuestCart());
      setWishlistItems(loadGuestWishlist());
      setOrders(loadGuestOrders());
      const book = loadAddressBook();
      setAddressBook(book);
      setSavedShipping(book.find((a) => a.isDefault) ?? book[0] ?? loadSavedShipping());
      setAdminOrders([]);
      setIsAdminOpen(false);
      showToast('Signed out');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveAddress = async (info: SavedShippingInfo, setAsDefault = true) => {
    const addrId = info.id?.trim() || (addressBook.length === 0 ? 'default' : `addr-${Date.now().toString(36)}`);
    const nextItem: SavedShippingInfo = {
      ...info,
      id: addrId,
      label: info.label?.trim() || 'Saved Address',
      isDefault: setAsDefault || addressBook.length === 0,
    };

    const nextBook = (() => {
      const exists = addressBook.some((a) => (a.id || 'default') === addrId);
      const updated = exists
        ? addressBook.map((a) => ((a.id || 'default') === addrId ? nextItem : a))
        : [nextItem, ...addressBook];
      return nextItem.isDefault
        ? updated.map((a) => ({ ...a, isDefault: (a.id || 'default') === addrId }))
        : updated;
    })();

    setAddressBook(nextBook);
    saveAddressBook(nextBook);
    if (nextItem.isDefault) {
      setSavedShipping(nextItem);
      saveLocalShipping(nextItem);
    }
    if (user && isCloudReady) {
      await saveRemoteAddress(user.uid, nextItem, addrId);
      if (nextItem.isDefault) {
        await Promise.all(
          nextBook
            .filter((a) => (a.id || 'default') !== addrId && a.isDefault)
            .map((a) => saveRemoteAddress(user.uid, { ...a, isDefault: false }, a.id || 'default'))
        );
      }
    }
    showToast('Shipping address saved');
  };

  const handleDeleteAddress = async (addressId: string) => {
    const nextBook = addressBook.filter((a) => (a.id || 'default') !== addressId);
    setAddressBook(nextBook);
    saveAddressBook(nextBook);
    const nextDefault = nextBook.find((a) => a.isDefault) ?? nextBook[0] ?? null;
    setSavedShipping(nextDefault);
    if (user && isCloudReady) {
      await deleteRemoteAddress(user.uid, addressId);
    }
    showToast('Address removed');
  };

  const handleSetDefaultAddress = async (addressId: string) => {
    const nextBook = addressBook.map((a) => ({
      ...a,
      isDefault: (a.id || 'default') === addressId,
    }));
    setAddressBook(nextBook);
    saveAddressBook(nextBook);
    const target = nextBook.find((a) => (a.id || 'default') === addressId) ?? null;
    setSavedShipping(target);
    if (target) {
      saveLocalShipping(target);
    }
    if (user && isCloudReady) {
      await Promise.all(
        nextBook.map((a) => saveRemoteAddress(user.uid, a, a.id || 'default'))
      );
    }
    showToast('Default address updated');
  };

  const handleAddToBag = async (
    product: Product,
    quantity = 1,
    variantLabel?: string,
    unitPrice?: number
  ) => {
    const safeVariant = variantLabel?.trim() || undefined;
    const effectivePrice = typeof unitPrice === 'number' ? unitPrice : product.price;
    const updated = addCartItem(
      cartItems,
      {
        id: product.id,
        title: product.title,
        category: product.category,
        price: effectivePrice,
        image: product.image,
        variantLabel: safeVariant,
      },
      quantity
    );
    setCartItems(updated);
    showToast(`Added ${product.title}${safeVariant ? ` (${safeVariant})` : ''} to bag`);
    if (user && isCloudReady) {
      const targetItem = updated.find(
        (i) => i.productId === product.id && (i.variantLabel || undefined) === safeVariant
      );
      if (targetItem) {
        try {
          await upsertRemoteCartItem(user.uid, targetItem);
        } catch (err) {
          setFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }
  };

  const handleUpdateQuantity = async (
    productId: string,
    nextQuantity: number,
    variantLabel?: string
  ) => {
    const safeVariant = variantLabel?.trim() || undefined;
    const removedItem =
      nextQuantity <= 0
        ? cartItems.find(
            (i) => i.productId === productId && (i.variantLabel || undefined) === safeVariant
          )
        : undefined;
    const updated = updateCartItemQuantity(cartItems, productId, nextQuantity, safeVariant);
    setCartItems(updated);

    if (removedItem) {
      showToast(`Removed ${removedItem.title}`, () => {
        void handleAddToBag(
          {
            id: removedItem.productId,
            title: removedItem.title,
            category: removedItem.category,
            price: removedItem.price,
            image: removedItem.image,
            images: [removedItem.image],
            description: '',
            rating: { rate: 4.5, count: 1 },
          },
          removedItem.quantity,
          removedItem.variantLabel,
          removedItem.price
        );
      });
    }

    if (user && isCloudReady) {
      try {
        if (nextQuantity <= 0) {
          await deleteRemoteCartItem(user.uid, productId, safeVariant);
        } else {
          const targetItem = updated.find(
            (i) => i.productId === productId && (i.variantLabel || undefined) === safeVariant
          );
          if (targetItem) {
            await upsertRemoteCartItem(user.uid, targetItem);
          }
        }
      } catch (err) {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleToggleWishlist = async (product: Product) => {
    const exists = wishlistItems.some((item) => item.productId === product.id);
    if (exists) {
      setWishlistItems((prev) => prev.filter((item) => item.productId !== product.id));
      showToast(`Removed ${product.title} from saved`);
      if (user && isCloudReady) {
        try {
          await removeRemoteWishlistItem(user.uid, product.id);
        } catch (err) {
          setFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    } else {
      const nextItem: WishlistItem = {
        productId: product.id,
        title: product.title,
        category: product.category,
        price: product.price,
        image: product.image,
        ratingRate: product.rating.rate,
      };
      setWishlistItems((prev) => [nextItem, ...prev]);
      showToast(`Saved ${product.title}`);
      if (user && isCloudReady) {
        try {
          await addRemoteWishlistItem(user.uid, nextItem);
        } catch (err) {
          setFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }
  };

  const handleRemoveWishlistItem = async (productId: string) => {
    setWishlistItems((prev) => prev.filter((item) => item.productId !== productId));
    if (user && isCloudReady) {
      try {
        await removeRemoteWishlistItem(user.uid, productId);
      } catch (err) {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleMoveWishlistToBag = async (item: WishlistItem) => {
    await handleAddToBag(
      {
        id: item.productId,
        title: item.title,
        category: item.category,
        price: item.price,
        image: item.image,
        images: [item.image],
        description: '',
        rating: { rate: item.ratingRate ?? 4.5, count: 1 },
      },
      1
    );
    await handleRemoveWishlistItem(item.productId);
  };

  const handleReorder = async (items: CartItem[]) => {
    let nextCart = [...cartItems];
    for (const item of items) {
      nextCart = addCartItem(
        nextCart,
        {
          id: item.productId,
          title: item.title,
          category: item.category,
          price: item.price,
          image: item.image,
          variantLabel: item.variantLabel,
        },
        item.quantity
      );
    }
    setCartItems(nextCart);
    if (user && isCloudReady) {
      try {
        await Promise.all(nextCart.map((i) => upsertRemoteCartItem(user.uid, i)));
      } catch (err) {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    }
    setIsCartOpen(true);
    showToast(`Added ${items.length} item${items.length === 1 ? '' : 's'} back to your bag`);
  };

  const handleRequestReturnOrCancel = async (
    order: PlacedOrder,
    action: 'cancelled' | 'return_requested',
    reason: string
  ) => {
    if (user && isCloudReady) {
      await requestOrderReturnOrCancel(user.uid, order.id, action, reason);
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, fulfillmentStatus: action, returnReason: reason } : o
        )
      );
    }
    setTrackedOrderState((prev) =>
      prev && prev.order.id === order.id
        ? {
            ...prev,
            order: { ...prev.order, fulfillmentStatus: action, returnReason: reason },
          }
        : prev
    );
    showToast(action === 'cancelled' ? 'Order cancelled' : 'Return request submitted');
  };

  const handleUpdateOrderAdmin = async (
    order: PlacedOrder,
    updates: { fulfillmentStatus: FulfillmentStatus; trackingNumber: string }
  ) => {
    if (order.userId && isAdmin) {
      await updateOrderFulfillmentAdmin(order.userId, order.id, updates);
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                fulfillmentStatus: updates.fulfillmentStatus,
                trackingNumber: updates.trackingNumber || undefined,
              }
            : o
        )
      );
    }
    showToast(`Updated #${order.orderNumber}`);
  };

  const handleUpsertPromoAdmin = async (promo: CustomPromoCode) => {
    await upsertPromoCodeAdmin(promo);
    showToast(`Promo ${promo.code.toUpperCase()} saved`);
  };

  const handleDeletePromoAdmin = async (codeId: string) => {
    await deletePromoCodeAdmin(codeId);
    showToast(`Promo ${codeId} deleted`);
  };

  const handleToggleCompare = useCallback(
    (product: Product) => {
      setCompareIds((prev) => {
        if (prev.includes(product.id)) {
          return prev.filter((id) => id !== product.id);
        }
        if (prev.length >= 3) {
          showToast('Compare up to 3 objects at a time');
          return prev;
        }
        showToast(`Added ${product.title} to comparison`);
        return [...prev, product.id];
      });
    },
    [showToast]
  );

  const handleProceedToCheckout = (promoCode: string) => {
    setCheckoutPromoCode(promoCode);
    setIsCartOpen(false);
    navigate({ page: 'checkout' });
  };

  const handlePlaceOrder = async (
    formData: CheckoutFormData,
    promoCode: string
  ): Promise<PlacedOrder> => {
    const totals = calculateCartTotals(cartItems, {
      promoCode,
      deliverySpeed: formData.deliverySpeed,
      customPromos,
    });
    const orderNumber = generateOrderNumber();

    if (formData.saveAddress) {
      const shippingInfo: SavedShippingInfo = {
        id: 'default',
        label: savedShipping?.label || 'Default',
        isDefault: true,
        customerName: formData.customerName.trim(),
        customerEmail: formData.customerEmail.trim(),
        phone: formData.phone.trim(),
        shippingAddress: formData.shippingAddress.trim(),
        city: formData.city.trim(),
        postalCode: formData.postalCode.trim(),
      };
      await handleSaveAddress(shippingInfo, true);
    }

    if (user && isCloudReady) {
      const placed = await placeOrderInFirestore(user.uid, {
        orderNumber,
        formData,
        totals,
        items: cartItems,
      });
      setCartItems([]);
      setCheckoutPromoCode('');
      setGiftMessage('');
      return placed;
    }

    const cardLast4 =
      formData.paymentMethod === 'card' ? extractCardLast4(formData.cardNumber) : undefined;

    const guestOrder: PlacedOrder = {
      id: orderNumber,
      orderNumber,
      customerName: formData.customerName.trim(),
      customerEmail: formData.customerEmail.trim(),
      phone: formData.phone.trim() || undefined,
      shippingAddress: formData.shippingAddress.trim(),
      city: formData.city.trim(),
      postalCode: formData.postalCode.trim(),
      deliverySpeed: formData.deliverySpeed,
      deliveryNotes: formData.deliveryNotes.trim() || undefined,
      giftMessage: formData.giftMessage.trim() || undefined,
      paymentMethod: formData.paymentMethod,
      cardLast4,
      promoCode: totals.promoCode || undefined,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingFee: totals.shippingFee,
      tax: totals.tax,
      total: totals.total,
      itemCount: totals.itemCount,
      status: 'confirmed',
      createdAtMs: Date.now(),
      items: [...cartItems],
    };
    setOrders((prev) => [guestOrder, ...prev]);
    setCartItems([]);
    setCheckoutPromoCode('');
    setGiftMessage('');
    return guestOrder;
  };

  const handleStartRazorpayCheckout = async (
    formData: CheckoutFormData,
    promoCode: string
  ): Promise<PlacedOrder> => {
    const totals = calculateCartTotals(cartItems, {
      promoCode,
      deliverySpeed: formData.deliverySpeed,
      customPromos,
    });
    const orderNumber = generateOrderNumber();

    if (formData.saveAddress) {
      const shippingInfo: SavedShippingInfo = {
        id: 'default',
        label: savedShipping?.label || 'Default',
        isDefault: true,
        customerName: formData.customerName.trim(),
        customerEmail: formData.customerEmail.trim(),
        phone: formData.phone.trim(),
        shippingAddress: formData.shippingAddress.trim(),
        city: formData.city.trim(),
        postalCode: formData.postalCode.trim(),
      };
      await handleSaveAddress(shippingInfo, true);
    }

    const createResp = await fetch('/api/payments/razorpay/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cartItems,
        promoCode,
        deliverySpeed: formData.deliverySpeed,
        customerEmail: formData.customerEmail.trim(),
        orderNumber,
        giftMessage: formData.giftMessage.trim(),
      }),
    });
    const createData = (await createResp.json()) as {
      ok?: boolean;
      keyId?: string;
      razorpayOrderId?: string;
      amountPaise?: number;
      currency?: string;
      orderNumber?: string;
      totals?: {
        subtotal: number;
        discount: number;
        shippingFee: number;
        tax: number;
        total: number;
      };
      error?: string;
    };

    if (!createResp.ok || !createData.ok || !createData.keyId || !createData.razorpayOrderId) {
      throw new Error(createData.error || 'Could not initialize Razorpay checkout.');
    }

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      throw new Error('Could not load Razorpay Checkout. Check your connection and try again.');
    }

    const rzpResponse = await new Promise<RazorpaySuccessResponse>((resolve, reject) => {
      let settled = false;
      const instance = new window.Razorpay!({
        key: createData.keyId!,
        amount: createData.amountPaise ?? Math.max(100, Math.round(totals.total * 84 * 100)),
        currency: createData.currency || 'INR',
        name: 'Velorie',
        description: `Order ${createData.orderNumber || orderNumber}`,
        order_id: createData.razorpayOrderId!,
        prefill: {
          name: formData.customerName.trim(),
          email: formData.customerEmail.trim(),
          contact: formData.phone.trim() || undefined,
        },
        notes: {
          orderNumber: createData.orderNumber || orderNumber,
        },
        theme: {
          color: '#141413',
        },
        handler: (response) => {
          settled = true;
          resolve(response);
        },
        modal: {
          ondismiss: () => {
            if (!settled) {
              reject(new Error('Payment cancelled. Your bag is saved.'));
            }
          },
        },
      });
      instance.on('payment.failed', (payload) => {
        settled = true;
        reject(new Error(payload.error?.description || 'Razorpay payment failed.'));
      });
      instance.open();
    });

    const verifyResp = await fetch('/api/payments/razorpay/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rzpResponse),
    });
    const verifyData = (await verifyResp.json()) as {
      verified?: boolean;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      error?: string;
    };
    if (!verifyResp.ok || !verifyData.verified) {
      throw new Error(verifyData.error || 'Razorpay payment verification failed.');
    }

    const finalOrderNumber = createData.orderNumber || orderNumber;
    const paidFormData: CheckoutFormData = {
      ...formData,
      paymentMethod: 'razorpay',
    };
    const finalTotals = {
      ...totals,
      subtotal: createData.totals?.subtotal ?? totals.subtotal,
      discount: createData.totals?.discount ?? totals.discount,
      shippingFee: createData.totals?.shippingFee ?? totals.shippingFee,
      tax: createData.totals?.tax ?? totals.tax,
      total: createData.totals?.total ?? totals.total,
    };

    let placed: PlacedOrder;
    if (user && isCloudReady) {
      placed = await placeOrderInFirestore(user.uid, {
        orderNumber: finalOrderNumber,
        formData: paidFormData,
        totals: finalTotals,
        items: cartItems,
        paymentProvider: 'razorpay',
        paymentStatus: 'paid',
        razorpayOrderId: rzpResponse.razorpay_order_id,
        razorpayPaymentId: rzpResponse.razorpay_payment_id,
      });
    } else {
      placed = {
        id: finalOrderNumber,
        orderNumber: finalOrderNumber,
        customerName: paidFormData.customerName.trim(),
        customerEmail: paidFormData.customerEmail.trim(),
        phone: paidFormData.phone.trim() || undefined,
        shippingAddress: paidFormData.shippingAddress.trim(),
        city: paidFormData.city.trim(),
        postalCode: paidFormData.postalCode.trim(),
        deliverySpeed: paidFormData.deliverySpeed,
        deliveryNotes: paidFormData.deliveryNotes.trim() || undefined,
        giftMessage: paidFormData.giftMessage.trim() || undefined,
        paymentMethod: 'razorpay',
        paymentProvider: 'razorpay',
        paymentStatus: 'paid',
        razorpayOrderId: rzpResponse.razorpay_order_id,
        razorpayPaymentId: rzpResponse.razorpay_payment_id,
        promoCode: finalTotals.promoCode || undefined,
        subtotal: finalTotals.subtotal,
        discount: finalTotals.discount,
        shippingFee: finalTotals.shippingFee,
        tax: finalTotals.tax,
        total: finalTotals.total,
        itemCount: finalTotals.itemCount,
        status: 'confirmed',
        createdAtMs: Date.now(),
        items: [...cartItems],
      };
      setOrders((prev) => [placed, ...prev]);
    }

    setCartItems([]);
    setCheckoutPromoCode('');
    setGiftMessage('');
    showToast('Payment verified via Razorpay');
    return placed;
  };

  const handleSubmitReview = async (params: {
    productId: string;
    reviewerName: string;
    rating: number;
    comment: string;
  }) => {
    if (user && isCloudReady) {
      await addRemoteProductReview(user.uid, params);
      showToast('Review published');
      return;
    }
    const localReview: GuestProductReview = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: params.productId,
      reviewerName: params.reviewerName.trim(),
      rating: params.rating,
      comment: params.comment.trim(),
      createdAtMs: Date.now(),
    };
    setGuestReviewsRaw((prev) => [localReview, ...prev]);
    showToast('Review saved on this device');
  };

  const handleDeleteReview = async (review: ProductReviewRecord) => {
    if (review.source === 'cloud') {
      await deleteRemoteProductReview(review.id);
      showToast('Review deleted');
      return;
    }
    setGuestReviewsRaw((prev) => prev.filter((r) => r.id !== review.id));
    showToast('Review removed');
  };

  const guestReviews = useMemo<ProductReviewRecord[]>(
    () =>
      guestReviewsRaw.map((r) => ({
        id: r.id,
        userId: 'guest',
        productId: r.productId,
        reviewerName: r.reviewerName,
        rating: r.rating,
        comment: r.comment,
        createdAtMs: r.createdAtMs,
        source: 'local',
      })),
    [guestReviewsRaw]
  );

  const categories = useMemo(() => extractCategories(products), [products]);
  const categoryCounts = useMemo(() => getCategoryCounts(products), [products]);
  const brands = useMemo(() => extractBrands(products), [products]);
  const wishlistIds = useMemo(
    () => new Set(wishlistItems.map((i) => i.productId)),
    [wishlistItems]
  );
  const compareIdSet = useMemo(() => new Set(compareIds), [compareIds]);
  const compareProducts = useMemo(
    () =>
      compareIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [compareIds, products]
  );
  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, products]
  );

  const filteredProducts = useMemo(() => {
    const parsedMin = minPrice.trim() !== '' ? Number(minPrice) : null;
    const parsedMax = maxPrice.trim() !== '' ? Number(maxPrice) : null;
    return filterAndSortProducts(products, {
      category: selectedCategory,
      brand: selectedBrand,
      search: searchQuery,
      sort: sortBy,
      minPrice: parsedMin,
      maxPrice: parsedMax,
      minRating,
      inStockOnly,
      onSaleOnly,
    });
  }, [
    products,
    selectedCategory,
    selectedBrand,
    searchQuery,
    sortBy,
    minPrice,
    maxPrice,
    minRating,
    inStockOnly,
    onSaleOnly,
  ]);

  const activeProduct = useMemo(
    () =>
      route.page === 'product' && route.productId
        ? products.find((p) => p.id === route.productId) ?? null
        : null,
    [route.page, route.productId, products]
  );

  const relatedProducts = useMemo(
    () => (activeProduct ? getRelatedProducts(products, activeProduct, 3) : []),
    [products, activeProduct]
  );

  const totals = useMemo(() => calculateCartTotals(cartItems), [cartItems]);
  const activeSourceLabel = getActiveSourceLabel(apiConfig, usingDemoCatalog);

  return (
    <div id="top" className="min-h-screen bg-[#FAF9F6] text-[#141413] flex flex-col">
      <Header
        cartCount={totals.itemCount}
        wishlistCount={wishlistItems.length}
        activePage={route.page}
        isAdmin={isAdmin}
        onNavigate={navigate}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenApiConfig={() => setIsApiModalOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        user={user}
        authLoading={authBusy}
        onOpenAuth={handleOpenAuth}
        onOpenAccount={() => setIsAccountOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      {authNotice && (
        <div
          role="status"
          className="bg-[#F2EFE9] border-b border-[#E6E2D8] px-4 py-2.5 text-center text-xs text-[#141413] flex flex-wrap items-center justify-center gap-3"
        >
          <span>{authNotice}</span>
          {user && !isVerifiedUser && (
            <>
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="font-medium underline cursor-pointer"
              >
                Resend
              </button>
              <button
                type="button"
                onClick={() => void handleRefreshVerification()}
                className="font-medium text-[#B45309] underline cursor-pointer"
              >
                I&apos;ve verified
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setAuthNotice(null)}
            className="text-[#57534E] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1">
        {route.page === 'home' && (
          <HomePage
            products={products}
            categories={categories}
            categoryCounts={categoryCounts}
            loading={loadingProducts}
            activeSourceLabel={activeSourceLabel}
            wishlistIds={wishlistIds}
            compareIds={compareIdSet}
            onToggleWishlist={(product) => void handleToggleWishlist(product)}
            onToggleCompare={handleToggleCompare}
            onInspectProduct={handleInspectProduct}
            onAddToBag={(product, qty, variantLabel, unitPrice) =>
              void handleAddToBag(product, qty ?? 1, variantLabel, unitPrice)
            }
            onNavigate={navigate}
          />
        )}

        {route.page === 'shop' && (
          <CatalogSection
            products={products}
            filteredProducts={filteredProducts}
            categories={categories}
            categoryCounts={categoryCounts}
            brands={brands}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            selectedBrand={selectedBrand}
            onSelectBrand={setSelectedBrand}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onSortChange={setSortBy}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            minRating={minRating}
            onMinRatingChange={setMinRating}
            inStockOnly={inStockOnly}
            onInStockOnlyChange={setInStockOnly}
            onSaleOnly={onSaleOnly}
            onSaleOnlyChange={setOnSaleOnly}
            wishlistIds={wishlistIds}
            onToggleWishlist={(product) => void handleToggleWishlist(product)}
            compareIds={compareIdSet}
            onToggleCompare={handleToggleCompare}
            recentlyViewedProducts={recentlyViewedProducts}
            loading={loadingProducts}
            error={fetchError}
            activeSourceLabel={activeSourceLabel}
            onRetry={() => void loadCatalog(apiConfig)}
            onOpenApiConfig={() => setIsApiModalOpen(true)}
            onLoadDemoCatalog={handleLoadDemoCatalog}
            onInspectProduct={handleInspectProduct}
            onAddToBag={(product, qty, variantLabel, unitPrice) =>
              void handleAddToBag(product, qty ?? 1, variantLabel, unitPrice)
            }
          />
        )}

        {route.page === 'product' && (
          <ProductPage
            product={activeProduct}
            loading={loadingProducts}
            relatedProducts={relatedProducts}
            isWishlisted={activeProduct ? wishlistIds.has(activeProduct.id) : false}
            isCompared={activeProduct ? compareIdSet.has(activeProduct.id) : false}
            user={user}
            isCloudReady={isCloudReady}
            guestReviews={guestReviews}
            onSubmitReview={handleSubmitReview}
            onDeleteReview={handleDeleteReview}
            onToggleWishlist={(product) => void handleToggleWishlist(product)}
            onToggleCompare={handleToggleCompare}
            onInspectProduct={handleInspectProduct}
            onNavigate={navigate}
            onAddToBag={(product, qty, variantLabel, unitPrice) =>
              void handleAddToBag(product, qty, variantLabel, unitPrice)
            }
          />
        )}

        {route.page === 'about' && (
          <AboutPage
            onNavigate={navigate}
            onOpenApiConfig={() => setIsApiModalOpen(true)}
          />
        )}

        {route.page === 'orders' && (
          <OrdersPage
            user={user}
            isVerifiedUser={isCloudReady}
            orders={orders}
            onNavigate={navigate}
            onOpenAuth={handleOpenAuth}
            onOpenAccount={() => setIsAccountOpen(true)}
            onReorder={(items) => void handleReorder(items)}
            onTrackOrder={(order, lineItems) => setTrackedOrderState({ order, lineItems })}
          />
        )}

        {route.page === 'support' && (
          <SupportPage
            initialTab={route.supportTab ?? 'shipping'}
            onSelectTab={(tab) => navigate({ page: 'support', supportTab: tab }, { replace: true })}
          />
        )}

        {route.page === 'checkout' && (
          <CheckoutPage
            items={cartItems}
            initialPromoCode={checkoutPromoCode}
            giftMessage={giftMessage}
            onGiftMessageChange={setGiftMessage}
            customPromos={customPromos}
            savedShipping={savedShipping}
            addresses={addressBook}
            user={user}
            razorpayConfigured={razorpayConfigured}
            onOpenAuth={handleOpenAuth}
            onBackToShop={() => navigate({ page: 'shop' })}
            onOpenBag={() => setIsCartOpen(true)}
            onViewOrders={() => navigate({ page: 'orders' })}
            onTrackOrder={(order) =>
              setTrackedOrderState({ order, lineItems: order.items ?? [] })
            }
            onPlaceOrder={handlePlaceOrder}
            onStartRazorpayCheckout={handleStartRazorpayCheckout}
          />
        )}
      </main>

      <SiteFooter
        user={user}
        onNavigate={navigate}
        onOpenAuth={handleOpenAuth}
        onOpenAccount={() => setIsAccountOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenApiConfig={() => setIsApiModalOpen(true)}
      />

      <OrderTrackingModal
        order={trackedOrderState?.order ?? null}
        lineItems={trackedOrderState?.lineItems ?? []}
        onClose={() => setTrackedOrderState(null)}
        onRequestReturnOrCancel={handleRequestReturnOrCancel}
      />

      <CompareModal
        isOpen={isCompareOpen}
        products={compareProducts}
        onClose={() => setIsCompareOpen(false)}
        onRemove={(productId) =>
          setCompareIds((prev) => prev.filter((id) => id !== productId))
        }
        onClear={() => {
          setCompareIds([]);
          setIsCompareOpen(false);
        }}
        onAddToBag={(product) => void handleAddToBag(product, 1)}
        onInspect={(product) => {
          setIsCompareOpen(false);
          handleInspectProduct(product);
        }}
      />

      <AdminDashboardModal
        isOpen={isAdminOpen && isAdmin}
        adminEmail={ADMIN_EMAIL}
        orders={adminOrders.length > 0 ? adminOrders : orders}
        customPromos={customPromos}
        onClose={() => setIsAdminOpen(false)}
        onUpdateOrder={handleUpdateOrderAdmin}
        onUpsertPromo={handleUpsertPromoAdmin}
        onDeletePromo={handleDeletePromoAdmin}
        razorpayWebhookConfigured={razorpayWebhookConfigured}
        getAdminIdToken={() => (user ? user.getIdToken() : Promise.resolve(null))}
      />

      <WishlistDrawer
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        items={wishlistItems}
        onRemoveItem={(id) => void handleRemoveWishlistItem(id)}
        onMoveToBag={(item) => void handleMoveWishlistToBag(item)}
        onInspectById={(productId) => {
          const found = products.find((p) => p.id === productId);
          if (found) handleInspectProduct(found);
        }}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        customPromos={customPromos}
        giftMessage={giftMessage}
        onGiftMessageChange={setGiftMessage}
        onUpdateQuantity={(id, qty, variantLabel) =>
          void handleUpdateQuantity(id, qty, variantLabel)
        }
        onRemoveItem={(id, variantLabel) => void handleUpdateQuantity(id, 0, variantLabel)}
        onProceedToCheckout={handleProceedToCheckout}
        user={user}
        onOpenAuth={handleOpenAuth}
      />

      <AuthModal
        isOpen={isAuthOpen}
        initialMode={authModalMode}
        onClose={() => setIsAuthOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onResetPassword={handleResetPassword}
        busy={authBusy}
      />

      <AccountDrawer
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        user={user}
        isVerifiedUser={isVerifiedUser}
        isAdmin={isAdmin}
        addresses={addressBook}
        ordersCount={orders.length}
        wishlistCount={wishlistItems.length}
        onSaveAddress={handleSaveAddress}
        onDeleteAddress={handleDeleteAddress}
        onSetDefaultAddress={handleSetDefaultAddress}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onJumpToOrders={() => navigate({ page: 'orders' })}
        onSignOut={handleSignOut}
        onResendVerification={handleResendVerification}
        onRefreshVerification={handleRefreshVerification}
        busy={authBusy}
      />

      <ApiConfigModal
        isOpen={isApiModalOpen}
        config={apiConfig}
        serverKeyConfigured={serverKeyConfigured}
        onClose={() => setIsApiModalOpen(false)}
        onApply={(next) => void handleApplyApiConfig(next)}
      />

      {/* Floating Comparison Tray */}
      {compareIds.length > 0 && route.page !== 'checkout' && (
        <div
          role="region"
          aria-label="Product comparison tray"
          className="fixed bottom-5 right-5 z-40 bg-white border border-[#141413]/20 rounded-xl shadow-xl px-4 py-3 flex items-center gap-3"
        >
          <div className="text-xs">
            <p className="font-semibold text-[#141413]">
              Compare ({compareIds.length}/3)
            </p>
            <p className="text-[#57534E] hidden sm:block">Side-by-side specs</p>
          </div>
          <button
            type="button"
            onClick={() => setIsCompareOpen(true)}
            className="px-3.5 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-[#292926] cursor-pointer whitespace-nowrap"
          >
            Compare Now
          </button>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="text-xs text-[#57534E] hover:text-[#141413] cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 bg-[#141413] text-white px-4 py-2.5 rounded-lg shadow-lg text-xs flex items-center gap-3 max-w-sm"
        >
          <span className="truncate">{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="text-amber-300 font-semibold hover:underline cursor-pointer shrink-0"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CurrencyProvider>
        <StorefrontContent />
      </CurrencyProvider>
    </ErrorBoundary>
  );
}
