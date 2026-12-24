export type AppPage =
  | 'home'
  | 'shop'
  | 'product'
  | 'about'
  | 'orders'
  | 'checkout'
  | 'support';

export interface ParsedRoute {
  page: AppPage;
  productId?: string;
  category?: string;
  searchQuery?: string;
  supportTab?: 'shipping' | 'returns' | 'privacy' | 'terms';
}

export function parseRoute(pathname: string, search: string): ParsedRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  // Keep backwards compatibility for ?product={id} share links
  const queryProduct = params.get('product');
  if (queryProduct && cleanPath === '/') {
    return { page: 'product', productId: decodeURIComponent(queryProduct) };
  }

  if (cleanPath === '/shop' || cleanPath === '/collection' || cleanPath === '/catalog') {
    return {
      page: 'shop',
      category: params.get('category') || undefined,
      searchQuery: params.get('q') || undefined,
    };
  }

  if (cleanPath.startsWith('/product/')) {
    const rawId = cleanPath.slice('/product/'.length).trim();
    if (rawId) {
      return { page: 'product', productId: decodeURIComponent(rawId) };
    }
    return { page: 'shop' };
  }

  if (cleanPath === '/about' || cleanPath === '/craft') {
    return { page: 'about' };
  }

  if (cleanPath === '/orders') {
    return { page: 'orders' };
  }

  if (cleanPath === '/checkout') {
    return { page: 'checkout' };
  }

  if (cleanPath === '/support' || cleanPath === '/policies' || cleanPath === '/contact') {
    const topic = params.get('topic');
    const supportTab =
      topic === 'returns' || topic === 'privacy' || topic === 'terms' ? topic : 'shipping';
    return { page: 'support', supportTab };
  }

  return { page: 'home' };
}

export function buildPath(route: ParsedRoute): string {
  switch (route.page) {
    case 'shop': {
      const p = new URLSearchParams();
      if (route.category && route.category !== 'all') p.set('category', route.category);
      if (route.searchQuery && route.searchQuery.trim()) p.set('q', route.searchQuery.trim());
      const qs = p.toString();
      return qs ? `/shop?${qs}` : '/shop';
    }
    case 'product':
      return route.productId ? `/product/${encodeURIComponent(route.productId)}` : '/shop';
    case 'about':
      return '/about';
    case 'orders':
      return '/orders';
    case 'checkout':
      return '/checkout';
    case 'support':
      return route.supportTab && route.supportTab !== 'shipping'
        ? `/support?topic=${route.supportTab}`
        : '/support';
    case 'home':
    default:
      return '/';
  }
}
