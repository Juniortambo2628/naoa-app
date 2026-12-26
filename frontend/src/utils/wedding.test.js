import { describe, it, expect } from 'vitest';
import { weddingSlug, weddingBase, weddingPath } from './wedding';

describe('wedding paths', () => {
  it('reads the slug from /w/{slug}', () => {
    expect(weddingSlug('/w/amina-tom')).toBe('amina-tom');
    expect(weddingSlug('/w/amina-tom/admin/dashboard')).toBe('amina-tom');
    expect(weddingBase('/w/amina-tom/rsvp')).toBe('/w/amina-tom');
  });

  it('is empty outside a wedding', () => {
    expect(weddingSlug('/')).toBeNull();
    expect(weddingSlug('/sign-in')).toBeNull();
    expect(weddingSlug('/wedding')).toBeNull();
    expect(weddingBase('/weddings')).toBe('');
  });

  it('builds paths inside a wedding', () => {
    expect(weddingPath('amina-tom')).toBe('/w/amina-tom');
    expect(weddingPath('amina-tom', '/admin/dashboard')).toBe('/w/amina-tom/admin/dashboard');
  });
});
