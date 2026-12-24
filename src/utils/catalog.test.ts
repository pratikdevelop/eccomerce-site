import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRequestTarget,
  extractBrands,
  extractCategories,
  filterAndSortProducts,
  formatCategoryLabel,
  getCategoryCounts,
  getRelatedProducts,
  isSafeAssetUrl,
  normalizeProductsResponse,
  validateEndpointUrl,
} from './catalog';

test('validateEndpointUrl accepts http/https and rejects invalid protocols', () => {
  assert.equal(validateEndpointUrl('https://dummyjson.com/products'), null);
  assert.equal(validateEndpointUrl('http://localhost:4000/items'), null);
  assert.ok(validateEndpointUrl(''));
  assert.ok(validateEndpointUrl('ftp://example.com/products'));
  assert.ok(validateEndpointUrl('not a url'));
});

test('isSafeAssetUrl blocks javascript and data URIs', () => {
  assert.equal(isSafeAssetUrl('https://cdn.example.com/a.jpg'), true);
  assert.equal(isSafeAssetUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeAssetUrl('//evil.example.com/a.jpg'), false);
  assert.equal(isSafeAssetUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAssetUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('buildRequestTarget attaches API keys according to headerType', () => {
  const bearer = buildRequestTarget({
    preset: 'custom',
    endpointUrl: 'https://api.example.com/products',
    apiKey: 'secret-123',
    headerType: 'bearer',
  });
  assert.equal(bearer.headers.Authorization, 'Bearer secret-123');
  assert.equal(bearer.url, 'https://api.example.com/products');

  const xApiKey = buildRequestTarget({
    preset: 'custom',
    endpointUrl: 'https://api.example.com/products',
    apiKey: 'key-456',
    headerType: 'x-api-key',
  });
  assert.equal(xApiKey.headers['X-API-Key'], 'key-456');

  const query = buildRequestTarget({
    preset: 'custom',
    endpointUrl: 'https://api.example.com/products?limit=10',
    apiKey: 'q-789',
    headerType: 'query',
  });
  assert.equal(query.url, 'https://api.example.com/products?limit=10&apiKey=q-789');
});

test('normalizeProductsResponse preserves rich metadata and reviews', () => {
  const dummyJson = normalizeProductsResponse({
    products: [
      {
        id: 1,
        title: 'Sculptural Oak Chair',
        price: 180,
        discountPercentage: 10,
        category: 'furniture',
        thumbnail: 'https://cdn.example.com/thumb.jpg',
        images: ['https://cdn.example.com/1.jpg', 'javascript:alert(1)'],
        rating: 4.94,
        sku: 'FUR-OAK-1',
        weight: 6.4,
        dimensions: { width: 55, height: 82, depth: 50 },
        warrantyInformation: '2 year warranty',
        returnPolicy: '30 days',
        reviews: [{ rating: 5, comment: 'Solid build', date: '2026-10-01', reviewerName: 'Ava' }],
      },
    ],
  });
  assert.equal(dummyJson.length, 1);
  assert.equal(dummyJson[0].discountPercentage, 10);
  assert.equal(dummyJson[0].originalPrice, 200);
  assert.equal(dummyJson[0].images.length, 2); // unsafe javascript: stripped
  assert.equal(dummyJson[0].reviews?.length, 1);
  assert.equal(dummyJson[0].dimensions?.width, 55);
  assert.equal(dummyJson[0].warrantyInformation, '2 year warranty');

  assert.throws(() => normalizeProductsResponse({ message: 'Not found' }));
});

test('filterAndSortProducts supports category, brand, sale, search, price range, rating, stock, and related items', () => {
  const sample = normalizeProductsResponse([
    { id: 1, title: 'Brass Lamp', brand: 'Nord Studio', price: 200, stock: 5, category: 'lighting', rating: { rate: 4.2, count: 10 } },
    { id: 2, title: 'Ceramic Vase', brand: 'Kanso', price: 60, stock: 0, category: 'decor', rating: { rate: 4.9, count: 30 } },
    { id: 3, title: 'Amber Pendant Lamp', brand: 'Nord Studio', price: 320, stock: 3, discountPercentage: 15, category: 'lighting', rating: { rate: 4.7, count: 15 } },
  ]);

  assert.deepEqual(extractCategories(sample), ['decor', 'lighting']);
  assert.deepEqual(extractBrands(sample), ['Kanso', 'Nord Studio']);
  assert.deepEqual(getCategoryCounts(sample), { all: 3, lighting: 2, decor: 1 });
  assert.equal(formatCategoryLabel('home-decoration'), 'Home Decoration');

  const ranged = filterAndSortProducts(sample, {
    category: 'all',
    search: '',
    sort: 'price-asc',
    minPrice: 100,
    maxPrice: 250,
  });
  assert.deepEqual(
    ranged.map((p) => p.id),
    ['1']
  );

  const highRatedInStock = filterAndSortProducts(sample, {
    category: 'all',
    search: '',
    sort: 'rating-desc',
    minRating: 4.5,
    inStockOnly: true,
  });
  assert.deepEqual(
    highRatedInStock.map((p) => p.id),
    ['3']
  );

  const byBrandAndSale = filterAndSortProducts(sample, {
    category: 'all',
    search: '',
    sort: 'featured',
    brand: 'Nord Studio',
    onSaleOnly: true,
  });
  assert.deepEqual(
    byBrandAndSale.map((p) => p.id),
    ['3']
  );

  const related = getRelatedProducts(sample, sample[0], 2);
  assert.equal(related[0].id, '3'); // same category prioritized
  assert.equal(related.length, 2);
});
