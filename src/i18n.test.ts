import { describe, expect, it } from 'vitest';
import { detectLang, t } from './i18n.ts';

describe('detectLang', () => {
  it('uses the stored choice first (shared with the portfolio site)', () => {
    expect(detectLang('de', ['en-US'])).toBe('de');
    expect(detectLang('en', ['de-AT'])).toBe('en');
  });

  it('falls back to the browser language', () => {
    expect(detectLang(null, ['de-AT', 'en'])).toBe('de');
    expect(detectLang(null, ['fr-FR', 'de'])).toBe('de');
  });

  it('defaults to English', () => {
    expect(detectLang(null, ['fr-FR'])).toBe('en');
    expect(detectLang('xx', [])).toBe('en');
  });
});

describe('t', () => {
  it('returns the string in the requested language', () => {
    expect(t('layers', 'en')).toBe('Layers');
    expect(t('layers', 'de')).toBe('Ebenen');
  });
});
