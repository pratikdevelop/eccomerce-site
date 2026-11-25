import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRequestTarget,
  extractCategories,
  filterAndSortProducts,
  formatCategoryLabel,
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

test('normalizeProductsResponse handles DummyJSON, FakeStoreAPI, and custom shapes', () => {
  const dummyJson = normalizeProductsResponse({
    products: [
      {
        id: 1,
        title: 'Essence Mascara',
        price: 9.99,
        category: 'beauty',
        thumbnail: 'https://cdn.example.com/thumb.jpg',
        images: ['https://cdn.example.com/1.jpg'],
        rating: 4.94,
        reviews: [{}, {}],
      },
    ],
  });
  assert.equal(dummyJson.length, 1);
  assert.equal(dummyJson[0].id, '1');
  assert.equal(dummyJson[0].rating.rate, 4.94);
  assert.equal(dummyJson[0].rating.count, 2);

  const fakeStore = normalizeProductsResponse([
    {
      id: 42,
      title: 'Canvas Backpack',
      price: 109.95,
      category: "men's clothing",
      image: 'https://fakestoreapi.com/img/bag.jpg',
      rating: { rate: 3.9, count: 120 },
    },
  ]);
  assert.equal(fakeStore.length, 1);
  assert.equal(fakeStore[0].rating.rate, 3.9);
  assert.equal(fakeStore[0].rating.count, 120);

  assert.throws(() => normalizeProductsResponse({ message: 'Not found' }));
});

test('filterAndSortProducts filters by category, search query, and sorts reliably', () => {
  const sample = normalizeProductsResponse([
    { id: 1, title: 'Brass Lamp', price: 200, category: 'lighting', rating: { rate: 4.2, count: 10 } },
    { id: 2, title: 'Ceramic Vase', price: 60, category: 'decor', rating: { rate: 4.9, count: 30 } },
    { id: 3, title: 'Amber Pendant Lamp', price: 320, category: 'lighting', rating: { rate: 4.7, count: 15 } },
  ]);

  const categories = extractCategories(sample);
  assert.deepEqual(categories, ['decor', 'lighting']);
  assert.equal(formatCategoryLabel('mens-shirts'), 'Mens Shirts');

  const lightingOnly = filterAndSortProducts(sample, {
    category: 'lighting',
    search: '',
    sort: 'price-asc',
  });
  assert.deepEqual(
    lightingOnly.map((p) => p.id),
    ['1', '3']
  );

  const searchAmber = filterAndSortProducts(sample, {
    category: 'all',
    search: 'amber',
    sort: 'featured',
  });
  assert.deepEqual(
    searchAmber.map((p) => p.id),
    ['3']
  );

  const topRated = filterAndSortProducts(sample, {
    category: 'all',
    search: '',
    sort: 'rating-desc',
  });
  assert.deepEqual(
    topRated.map((p) => p.id),
    ['2', '3', '1']
  );
});
