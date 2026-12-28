import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('loads cleanly, without requests to other addresses', async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    // The browser also reports violations of the Content Security Policy here.
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  page.on('response', (response) => {
    if (!response.ok()) problems.push(`${response.status()}: ${response.url()}`);
  });
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL ?? '')) problems.push(`outside app: ${request.url()}`);
  });

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'SkillsMapStudio' })).toBeVisible();
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toBeAttached();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
  expect(problems).toEqual([]);
});
