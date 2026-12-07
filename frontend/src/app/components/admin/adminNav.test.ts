import { describe, expect, it } from 'vitest';
import { adminNavTarget } from '@/app/components/admin/adminNav';

describe('adminNavTarget', () => {
  it('uses the tab on the dashboard, defaulting to books', () => {
    expect(adminNavTarget('/admin/dashboard', 'orders')).toBe('orders');
    expect(adminNavTarget('/admin/dashboard', null)).toBe('books');
    expect(adminNavTarget('/admin/dashboard', 'nonsense')).toBe('books');
  });

  it('maps add/edit pages to their section', () => {
    expect(adminNavTarget('/admin/books/new', null)).toBe('books');
    expect(adminNavTarget('/admin/products/abc/edit', null)).toBe('products');
    expect(adminNavTarget('/admin/gatherings/abc/registrations', null)).toBe('gatherings');
  });

  it('maps account pages', () => {
    expect(adminNavTarget('/admin/admins', null)).toBe('admins');
    expect(adminNavTarget('/admin/admins/new', null)).toBe('admins');
    expect(adminNavTarget('/admin/change-password', null)).toBe('password');
  });
});
