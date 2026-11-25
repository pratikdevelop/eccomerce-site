import {
  ApiConfig,
  buildRequestTarget,
  normalizeProductsResponse,
  Product,
} from '../utils/catalog';

export async function fetchProductsFromApi(
  config: ApiConfig,
  externalSignal?: AbortSignal
): Promise<Product[]> {
  const { url, headers } = buildRequestTarget(config);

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

    let jsonPayload: unknown;
    try {
      jsonPayload = await response.json();
    } catch {
      throw new Error('The API endpoint did not return valid JSON.');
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
        `Network or CORS error reaching ${url}. Ensure the endpoint is reachable and allows browser requests.`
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
