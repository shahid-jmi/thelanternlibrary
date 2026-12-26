import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';

const send = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock('../../config/r2.js', () => ({
  r2: async () => ({
    client: { send },
    sdk: { PutObjectCommand: class {}, DeleteObjectCommand: class {} },
  }),
}));

import ValidationError from '../errors/ValidationError.js';
import { assertUsableImage, MAX_INPUT_PIXELS } from './imageInput.js';
import { uploadItemImage } from './item-images.service.js';
import { uploadCoverImageAsset } from './cover-image.service.js';

const solidPng = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#7a4' } })
    .png({ compressionLevel: 9 })
    .toBuffer();

beforeEach(() => send.mockClear());

describe('image uploads', () => {
  it('refuses a small file that decodes to a huge picture, before decoding it', async () => {
    // 7000 × 7000 = 49 MP of one colour: a tiny PNG, a large bitmap.
    const bomb = await solidPng(7000, 7000);
    expect(bomb.length).toBeLessThan(2 * 1024 * 1024);
    expect(7000 * 7000).toBeGreaterThan(MAX_INPUT_PIXELS);

    await expect(uploadItemImage(bomb, 'books')).rejects.toBeInstanceOf(ValidationError);
    await expect(uploadCoverImageAsset(bomb, 'categories')).rejects.toThrow(/too large/);
    expect(send).not.toHaveBeenCalled();
  }, 30_000);

  it('refuses a file that only claims to be an image', async () => {
    const fake = Buffer.from('<?php echo "not a picture"; ?>');
    await expect(assertUsableImage(fake)).rejects.toThrow(/not a JPG, PNG or WEBP/);
    await expect(uploadItemImage(fake, 'books')).rejects.toBeInstanceOf(ValidationError);
    expect(send).not.toHaveBeenCalled();
  });

  it('still takes an ordinary photo', async () => {
    const photo = await solidPng(1600, 1200);
    const saved = await uploadItemImage(photo, 'books');
    expect(saved.key).toMatch(/^books\/[0-9a-f-]{36}\.webp$/);
    expect(send).toHaveBeenCalledTimes(3); // large, medium and thumbnail
  });
});
