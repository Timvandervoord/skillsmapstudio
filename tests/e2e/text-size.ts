import { test as base } from '@playwright/test';

/** What browsers use when the user changes nothing. */
const defaultSize = 16;

/**
 * Lets a test choose the text size that the user has set in the browser. A font size on the page is
 * something else, because media queries ignore it.
 */
export const test = base.extend<{ textSize: number }>({
  textSize: [defaultSize, { option: true }],

  page: async (
    { page, textSize, browserName, playwright, viewport, baseURL, contextOptions },
    use,
    testInfo,
  ) => {
    testInfo.skip(
      textSize !== defaultSize && browserName === 'webkit',
      'Playwright cannot change the text size of WebKit',
    );
    if (textSize === defaultSize) return use(page);
    if (browserName === 'chromium') {
      const session = await page.context().newCDPSession(page);
      await session.send('Page.setFontSizes', { fontSizes: { standard: textSize } });
      return use(page);
    }
    // Firefox reads this setting only when it starts.
    const browser = await playwright.firefox.launch({
      firefoxUserPrefs: { 'font.size.variable.x-western': textSize },
    });
    const options = { ...contextOptions, viewport, ...(baseURL ? { baseURL } : {}) };
    await use(await browser.newPage(options));
    await browser.close();
  },
});
