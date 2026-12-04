import { test as base, expect, type Page } from '@playwright/test';

export interface CspViolation {
  directive: string;
  blockedURI: string;
}

/**
 * Every test page records CSP violations. Each test checks the list is empty at
 * the end, so any test that triggers a violation fails.
 */
export const test = base.extend<{ cspViolations: CspViolation[] }>({
  cspViolations: async ({ page }, use) => {
    const violations: CspViolation[] = [];
    await page.exposeFunction('__reportCsp', (v: CspViolation) => {
      violations.push(v);
    });
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => {
        (
          window as unknown as { __reportCsp: (v: unknown) => void }
        ).__reportCsp({
          directive: e.violatedDirective,
          blockedURI: e.blockedURI,
        });
      });
    });
    page.on('console', (msg) => {
      if (
        msg.type() === 'error' &&
        /Content Security Policy/i.test(msg.text())
      ) {
        violations.push({ directive: 'console', blockedURI: msg.text() });
      }
    });
    await use(violations);
    expect(violations, 'CSP violations').toEqual([]);
  },
});

export { expect };

export async function openMap(
  page: Page,
  lang: 'en' | 'de' = 'en',
): Promise<void> {
  await page.addInitScript((l) => {
    if (!sessionStorage.getItem('__langSet')) {
      localStorage.setItem('lang', l);
      sessionStorage.setItem('__langSet', '1');
    }
  }, lang);
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-map-ready', 'true');
}

/** Waits until the map has finished loading and drawing everything. */
export async function mapIdle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const map = (
          window as unknown as { alpineMap: import('maplibre-gl').Map }
        ).alpineMap;
        // A repaint guarantees one more `idle` once nothing is pending.
        map.once('idle', () => resolve());
        map.triggerRepaint();
      }),
  );
}

/** On phones the layer panel is a closed bottom sheet; open it. No-op on desktop. */
export async function openPanel(
  page: Page,
  label = 'Show layers',
): Promise<void> {
  const toggle = page.getByRole('button', { name: label });
  if (await toggle.isVisible()) await toggle.click();
}
