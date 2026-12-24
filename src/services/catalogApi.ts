import {
  ApiConfig,
  buildRequestTarget,
  CURATED_DUMMYJSON_CATEGORIES,
  normalizeProductsResponse,
  PRESET_ENDPOINTS,
  Product,
} from '../utils/catalog';

export interface EndpointTestResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  itemCount: number;
  sampleTitle?: string;
  samplePrice?: number;
  viaProxy: boolean;
  error?: string;
}

async function fetchViaServerProxy(
  config: ApiConfig,
  signal: AbortSignal
): Promise<{ status: number; latencyMs: number; payload: unknown }> {
  const response = await fetch('/api/catalog-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: config.endpointUrl.trim(),
      apiKey: config.apiKey.trim(),
      headerType: config.headerType,
      useServerDefault: Boolean(config.useServerDefaultKey),
    }),
    signal,
  });

  const data = (await response.json().catch(() => null)) as {
    ok?: boolean;
    status?: number;
    latencyMs?: number;
    payload?: unknown;
    error?: string;
  } | null;

  if (!response.ok || !data?.ok) {
    throw new Error(
      data?.error || `Catalog proxy returned HTTP ${response.status} (${response.statusText}).`
    );
  }

  return {
    status: data.status ?? response.status,
    latencyMs: data.latencyMs ?? 0,
    payload: data.payload,
  };
}

async function fetchCuratedDummyJson(
  externalSignal?: AbortSignal
): Promise<Product[]> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 14000);
  const onParentAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onParentAbort, { once: true });
  }

  try {
    const requests = CURATED_DUMMYJSON_CATEGORIES.map(async (cat) => {
      const url = `https://dummyjson.com/products/category/${encodeURIComponent(cat)}?limit=6`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching category "${cat}".`);
      }
      const json = await res.json();
      return normalizeProductsResponse(json);
    });

    const settled = await Promise.allSettled(requests);
    const merged: Product[] = [];
    const seen = new Set<string>();
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        for (const product of outcome.value) {
          if (!seen.has(product.id)) {
            seen.add(product.id);
            merged.push(product);
          }
        }
      }
    }

    if (merged.length === 0) {
      throw new Error('Could not load curated DummyJSON categories. Please retry or check network connectivity.');
    }

    return merged;
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onParentAbort);
    }
  }
}

export async function fetchProductsFromApi(
  config: ApiConfig,
  externalSignal?: AbortSignal
): Promise<Product[]> {
  const isDefaultCuratedDummyJson =
    config.preset === 'dummyjson' &&
    config.endpointUrl.trim() === PRESET_ENDPOINTS.dummyjson &&
    !config.useProxy &&
    !config.apiKey.trim();

  if (isDefaultCuratedDummyJson) {
    return fetchCuratedDummyJson(externalSignal);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);
  const abortFromParent = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', abortFromParent, { once: true });
    }
  }

  try {
    let jsonPayload: unknown;

    if (config.useProxy) {
      const result = await fetchViaServerProxy(config, controller.signal);
      jsonPayload = result.payload;
    } else {
      const { url, headers } = buildRequestTarget(config);
      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error(
            `Authentication failed (HTTP ${response.status}). Verify your API key and header format in API Source settings.`
          );
        }
        if (response.status === 404) {
          throw new Error(
            `Endpoint not found (HTTP 404) at ${url}. Check the path or switch back to a preset.`
          );
        }
        throw new Error(`REST API returned HTTP ${response.status} (${response.statusText || 'Error'}).`);
      }

      try {
        jsonPayload = await response.json();
      } catch {
        throw new Error('The API endpoint did not return valid JSON.');
      }
    }

    const normalized = normalizeProductsResponse(jsonPayload);
    if (normalized.length === 0) {
      throw new Error('The API returned 0 products.');
    }

    return normalized;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw err;
      }
      throw new Error('The product catalog request timed out after 12 seconds.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        `Network or CORS error reaching ${config.endpointUrl}. Enable "Use Server CORS Proxy" in API Source settings or verify the endpoint URL.`
      );
    }
    throw err instanceof Error ? err : new Error('Failed to load product catalog.');
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', abortFromParent);
    }
  }
}

export async function testApiEndpoint(config: ApiConfig): Promise<EndpointTestResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  const start = Date.now();

  try {
    let status = 200;
    let latencyMs = 0;
    let payload: unknown;

    if (config.useProxy) {
      const proxied = await fetchViaServerProxy(config, controller.signal);
      status = proxied.status;
      latencyMs = proxied.latencyMs;
      payload = proxied.payload;
    } else {
      const { url, headers } = buildRequestTarget(config);
      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      status = response.status;
      latencyMs = Date.now() - start;
      if (!response.ok) {
        return {
          ok: false,
          status,
          latencyMs,
          itemCount: 0,
          viaProxy: false,
          error: `HTTP ${status} (${response.statusText || 'Request failed'})`,
        };
      }
      payload = await response.json();
    }

    const products = normalizeProductsResponse(payload);
    return {
      ok: true,
      status,
      latencyMs: latencyMs || Date.now() - start,
      itemCount: products.length,
      sampleTitle: products[0]?.title,
      samplePrice: products[0]?.price,
      viaProxy: Boolean(config.useProxy),
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - start,
      itemCount: 0,
      viaProxy: Boolean(config.useProxy),
      error:
        err instanceof TypeError
          ? 'CORS or network failure. Try enabling "Use Server CORS Proxy".'
          : err instanceof Error
          ? err.message
          : 'Endpoint test failed.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
