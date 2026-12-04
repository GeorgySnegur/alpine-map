import { expect, openMap, test } from './fixtures.ts';

test('the layer panel is a bottom sheet on phones', async ({
  page,
  cspViolations,
  isMobile,
}) => {
  test.skip(!isMobile, 'phone layout only');
  void cspViolations;
  await openMap(page);

  const toggle = page.getByRole('button', { name: 'Show layers' });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('checkbox', { name: 'Power grid' })).toBeHidden();

  await toggle.click();
  const hide = page.getByRole('button', { name: 'Hide layers' });
  await expect(hide).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByRole('checkbox', { name: 'Power grid' }),
  ).toBeVisible();
});
