import { describe, expect, it } from 'vitest';
import { estimateFormDataBytes, isUploadTooLarge, MAX_UPLOAD_TOTAL_BYTES } from './uploadLimit';

const file = (bytes: number) =>
  new File([new Uint8Array(bytes)], 'photo.webp', { type: 'image/webp' });

describe('upload size limit', () => {
  it('counts every photo and field, with room for multipart overhead', () => {
    const form = new FormData();
    form.append('name', 'Kangri');
    form.append('images', file(1000));
    expect(estimateFormDataBytes(form)).toBeGreaterThanOrEqual(1006);
  });

  it('allows several photos that fit under 4 MB together', () => {
    const form = new FormData();
    for (let i = 0; i < 3; i += 1) form.append('images', file(1024 * 1024));
    expect(isUploadTooLarge(form)).toBe(false);
  });

  it('refuses photos that are over 4 MB together, even if each is small', () => {
    const form = new FormData();
    for (let i = 0; i < 5; i += 1) form.append('images', file(900 * 1024));
    expect(isUploadTooLarge(form)).toBe(true);
    expect(estimateFormDataBytes(form)).toBeGreaterThan(MAX_UPLOAD_TOTAL_BYTES);
  });
});

describe('api client', () => {
  it('stops an oversized photo upload before sending, with the API’s message', async () => {
    const { api, getErrorMessage } = await import('@/app/api/client');
    const { UPLOAD_TOO_LARGE_MESSAGE } = await import('./uploadLimit');
    const form = new FormData();
    form.append('images', file(MAX_UPLOAD_TOTAL_BYTES + 1));
    const error = await api.post('/admin/products', form).catch((e: unknown) => e);
    expect(getErrorMessage(error)).toBe(UPLOAD_TOO_LARGE_MESSAGE);
  });
});
