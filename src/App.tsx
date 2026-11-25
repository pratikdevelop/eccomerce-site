import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ApiConfigModal } from './components/ApiConfigModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CraftAndOrdersSection } from './components/CraftAndOrdersSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ProductDetailModal } from './components/ProductDetailModal';
import { auth, googleProvider } from './firebase';
import { fetchProductsFromApi } from './services/catalogApi';
import {
  deleteRemoteCartItem,
  ensureUserProfile,
  loadApiPreference,
  PlacedOrder,
  placeOrderInFirestore,
  saveApiPreference,
  subscribeToCartItems,
  subscribeToOrders,
  upsertRemoteCartItem,
} from './services/storefrontDb';
import {
  addCartItem,
  calculateCartTotals,
  CartItem,
  CheckoutFormData,
  generateOrderNumber,
  mergeGuestAndRemoteCart,
  updateCartItemQuantity,
} from './utils/cart';
import {
  ApiConfig,
  DEFAULT_API_CONFIG,
  DEMO_FALLBACK_PRODUCTS,
  extractCategories,
  filterAndSortProducts,
  Product,
  SortOption,
} from './utils/catalog';

function getActiveSourceLabel(config: ApiConfig, isUsingDemo: boolean): string {
  if (isUsingDemo) {
    return 'Demo Catalog';
  }
  if (config.preset === 'dummyjson') {
    return 'DummyJSON API';
  }
  if (config.preset === 'fakestore') {
    return 'FakeStoreAPI';
  }
  try {
    return new URL(config.endpointUrl).hostname;
  } catch {
    return 'Custom API';
  }
}

function StorefrontContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [apiConfig, setApiConfig] = useState<ApiConfig>(DEFAULT_API_CONFIG);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [usingDemoCatalog, setUsingDemoCatalog] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<PlacedOrder[]>([]);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const guestCartRef = useRef<CartItem[]>([]);
  const hasMergedOnLoginRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user) {
      guestCartRef.current = cartItems;
    }
  }, [cartItems, user]);

  // Surface Firestore errors cleanly to ErrorBoundary
  if (firestoreError) {
    throw firestoreError;
  }

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
          const savedPref = await loadApiPreference(nextUser.uid);
          if (savedPref && savedPref.endpointUrl) {
            setApiConfig((prev) => ({
              ...prev,
              preset: savedPref.preset,
              endpointUrl: savedPref.endpointUrl,
              headerType: savedPref.headerType,
            }));
          }
        } catch (err) {
          setFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        hasMergedOnLoginRef.current = null;
      }
    });
    return () => unsubscribe();
  }, []);

  // Firestore Cart & Orders real-time listeners (only when authReady && user)
  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    const unsubCart = subscribeToCartItems(
      user.uid,
      async (remoteItems) => {
        if (hasMergedOnLoginRef.current !== user.uid) {
          hasMergedOnLoginRef.current = user.uid;
          const pendingGuestItems = guestCartRef.current;
          if (pendingGuestItems.length > 0) {
            const merged = mergeGuestAndRemoteCart(pendingGuestItems, remoteItems);
            guestCartRef.current = [];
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

    const unsubOrders = subscribeToOrders(
      user.uid,
      (remoteOrders) => {
        setOrders(remoteOrders);
      },
      (err) => setFirestoreError(err)
    );

    return () => {
      unsubCart();
      unsubOrders();
    };
  }, [authReady, user]);

  // Fetch products whenever apiConfig changes
  const loadCatalog = useCallback(async (configToLoad: ApiConfig, signal?: AbortSignal) => {
    setLoadingProducts(true);
    setFetchError(null);
    setUsingDemoCatalog(false);
    try {
      const items = await fetchProductsFromApi(configToLoad, signal);
      setProducts(items);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setProducts([]);
      setFetchError(err instanceof Error ? err.message : 'Unable to reach product API.');
    } finally {
      if (!signal?.aborted) {
        setLoadingProducts(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCatalog(apiConfig, controller.signal);
    return () => controller.abort();
  }, [apiConfig, loadCatalog]);

  const handleApplyApiConfig = async (nextConfig: ApiConfig) => {
    setSelectedCategory('all');
    setSearchQuery('');
    setApiConfig(nextConfig);
    if (user) {
      try {
        await saveApiPreference(user.uid, nextConfig);
      } catch (err) {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleLoadDemoCatalog = () => {
    setFetchError(null);
    setUsingDemoCatalog(true);
    setSelectedCategory('all');
    setSearchQuery('');
    setProducts(DEMO_FALLBACK_PRODUCTS);
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google Sign-in was cancelled or blocked.';
      setAuthNotice(message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setCartItems([]);
      setOrders([]);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddToBag = async (product: Product, quantity = 1) => {
    const updated = addCartItem(cartItems, product, quantity);
    setCartItems(updated);
    if (user) {
      const targetItem = updated.find((i) => i.productId === product.id);
      if (targetItem) {
        try {
          await upsertRemoteCartItem(user.uid, targetItem);
        } catch (err) {
          setFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }
  };

  const handleUpdateQuantity = async (productId: string, nextQuantity: number) => {
    const updated = updateCartItemQuantity(cartItems, productId, nextQuantity);
    setCartItems(updated);
    if (user) {
      try {
        if (nextQuantity <= 0) {
          await deleteRemoteCartItem(user.uid, productId);
        } else {
          const targetItem = updated.find((i) => i.productId === productId);
          if (targetItem) {
            await upsertRemoteCartItem(user.uid, targetItem);
          }
        }
      } catch (err) {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleRemoveItem = async (productId: string) => {
    await handleUpdateQuantity(productId, 0);
  };

  const handlePlaceOrder = async (formData: CheckoutFormData): Promise<PlacedOrder> => {
    const totals = calculateCartTotals(cartItems);
    const orderNumber = generateOrderNumber();

    if (user) {
      const placed = await placeOrderInFirestore(user.uid, {
        orderNumber,
        formData,
        totals,
        items: cartItems,
      });
      setCartItems([]);
      return placed;
    }

    const guestOrder: PlacedOrder = {
      id: orderNumber,
      orderNumber,
      customerName: formData.customerName.trim(),
      customerEmail: formData.customerEmail.trim(),
      shippingAddress: formData.shippingAddress.trim(),
      city: formData.city.trim(),
      postalCode: formData.postalCode.trim(),
      paymentMethod: formData.paymentMethod,
      subtotal: totals.subtotal,
      shippingFee: totals.shippingFee,
      total: totals.total,
      itemCount: totals.itemCount,
      status: 'confirmed',
      createdAtMs: Date.now(),
      items: [...cartItems],
    };
    setOrders((prev) => [guestOrder, ...prev]);
    setCartItems([]);
    return guestOrder;
  };

  const categories = useMemo(() => extractCategories(products), [products]);
  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        category: selectedCategory,
        search: searchQuery,
        sort: sortBy,
      }),
    [products, selectedCategory, searchQuery, sortBy]
  );

  const totals = useMemo(() => calculateCartTotals(cartItems), [cartItems]);
  const activeSourceLabel = getActiveSourceLabel(apiConfig, usingDemoCatalog);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413] flex flex-col">
      <Header
        cartCount={totals.itemCount}
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        authLoading={authBusy}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {authNotice && (
        <div
          role="status"
          className="bg-[#F2EFE9] border-b border-[#E6E2D8] px-4 py-2.5 text-center text-xs text-[#141413]"
        >
          <span>{authNotice}</span>
          <button
            type="button"
            onClick={() => setAuthNotice(null)}
            className="ml-3 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1">
        <HeroSection
          totalProducts={products.length}
          activeSourceLabel={activeSourceLabel}
        />

        <CatalogSection
          products={products}
          filteredProducts={filteredProducts}
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          loading={loadingProducts}
          error={fetchError}
          activeSourceLabel={activeSourceLabel}
          onRetry={() => void loadCatalog(apiConfig)}
          onOpenApiConfig={() => setIsApiModalOpen(true)}
          onLoadDemoCatalog={handleLoadDemoCatalog}
          onInspectProduct={setInspectedProduct}
          onAddToBag={(product) => void handleAddToBag(product, 1)}
        />

        <CraftAndOrdersSection
          user={user}
          orders={orders}
          onSignIn={handleSignIn}
        />
      </main>

      <ProductDetailModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onAddToBag={(product, qty) => void handleAddToBag(product, qty)}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={(id, qty) => void handleUpdateQuantity(id, qty)}
        onRemoveItem={(id) => void handleRemoveItem(id)}
        onPlaceOrder={handlePlaceOrder}
        user={user}
        onSignIn={handleSignIn}
      />

      <ApiConfigModal
        isOpen={isApiModalOpen}
        config={apiConfig}
        onClose={() => setIsApiModalOpen(false)}
        onApply={(next) => void handleApplyApiConfig(next)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontContent />
    </ErrorBoundary>
  );
}
