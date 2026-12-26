// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL } from '@/app/lib/site';

describe('contact email', () => {
  it("matches the backend's default, so the address is the same everywhere", () => {
    const backend = readFileSync(
      path.resolve(__dirname, '../../../../backend/src/common/constants/contact.ts'),
      'utf8'
    );
    expect(backend).toContain(`DEFAULT_CONTACT_EMAIL = '${CONTACT_EMAIL}'`);
  });
});
