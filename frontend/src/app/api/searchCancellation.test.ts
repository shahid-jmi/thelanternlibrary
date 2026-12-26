import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/app/api/client';
import { getProducts } from '@/app/api/products';
import { getBooks } from '@/app/api/books';
import { getAdminOrders } from '@/app/api/orders';
import { getSubscribers } from '@/app/api/newsletter';
import { getInventory } from '@/app/api/inventory';
import { getAdminCustomers } from '@/app/api/customer';

// Search-driven lists hand React Query's abort signal to axios, so a search
// that's been typed over is cancelled instead of left to finish.
describe('search requests can be cancelled', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['products', () => getProducts({}, signal), { products: [] }],
    ['books', () => getBooks({}, signal), { books: [] }],
    ['admin orders', () => getAdminOrders({}, signal), { orders: [] }],
    ['subscribers', () => getSubscribers({ status: 'all', page: 1 }, signal), {}],
    ['inventory', () => getInventory({ status: 'all', page: 1 }, signal), []],
    ['customers', () => getAdminCustomers({ page: 1 }, signal), {}],
  ])('%s passes the signal on', async (_name, call, data) => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data });
    await call();
    expect(get.mock.calls[0][1]).toMatchObject({ signal });
  });
});

const signal = new AbortController().signal;
