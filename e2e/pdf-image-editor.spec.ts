import { expect, test } from '@playwright/test';

test('teacher reviews and edits converted PDF pages before saving', async ({ page }) => {
  await page.route('**/api/config', (route) => route.fulfill({ json: { success: true } }));
  await page.route('**/api/me', (route) => route.fulfill({ json: { data: { role: 'teacher' } } }));
  await page.route('**/api/uploads', (route) => route.fulfill({ json: { success: true, data: [] } }));
  await page.route('**/api/convert-pdf', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          sessionId: 'review-session',
          pdfName: 'worksheet.pdf',
          images: [{ name: 'page-1.png', url: '/api/pdf-reviews/review-session/images/page-1.png' }],
        },
      },
    })
  );
  await page.route('**/api/pdf-reviews/review-session/images/page-1.png', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1131"><rect width="800" height="1131" fill="white"/></svg>',
    })
  );
  await page.route('**/api/complete-pdf-review', (route) =>
    route.fulfill({ json: { success: true, data: null } })
  );

  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'worksheet.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test PDF'),
  });
  await page.getByRole('button', { name: 'Convert and review' }).click();

  await expect(page.getByRole('dialog', { name: 'Review and edit PDF pages' })).toBeVisible();
  await expect(page.getByText('worksheet.pdf · Page 1 of 1')).toBeVisible();
  await expect(page.getByLabel('Editable PDF page 1')).toBeVisible();

  await page.getByRole('button', { name: 'Rotate right' }).click();
  await page.getByLabel('Compare original').check();
  await page.getByLabel('Compare original').uncheck();

  const saveRequest = page.waitForRequest('**/api/complete-pdf-review');
  await page.getByRole('button', { name: 'Save activity' }).click();
  const request = await saveRequest;
  expect(request.method()).toBe('POST');
  expect(request.postDataBuffer()?.toString()).toContain('page-1.png');
});