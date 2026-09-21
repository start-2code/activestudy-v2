import { expect, test } from '@playwright/test';

test('teacher reviews and edits converted PDF pages before saving', async ({ page }) => {
  let nativeDialogOpened = false;
  page.on('dialog', async (dialog) => {
    nativeDialogOpened = true;
    await dialog.dismiss();
  });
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
  const canvas = page.getByLabel('Editable PDF page 1');
  await expect(canvas).toBeVisible();

  await page.getByRole('button', { name: 'Rotate right' }).click();
  const initialBounds = await canvas.boundingBox();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await canvas.boundingBox())?.width || 0).toBeGreaterThan(initialBounds?.width || 0);

  const widthBeforeErase = await canvas.evaluate((element) => (element as HTMLCanvasElement).width);
  await page.getByRole('button', { name: 'Delete selected area' }).click();
  const cropBounds = await canvas.boundingBox();
  if (!cropBounds) {
    throw new Error('Editable canvas is not visible');
  }
  await page.mouse.move(cropBounds.x + cropBounds.width * 0.2, cropBounds.y + cropBounds.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(cropBounds.x + cropBounds.width * 0.8, cropBounds.y + cropBounds.height * 0.8);
  await page.mouse.up();
  const anchoredSelection = await page.getByTestId('erase-selection').boundingBox();
  await page.mouse.move(cropBounds.x + cropBounds.width * 0.4, cropBounds.y + cropBounds.height * 0.4);
  expect(await page.getByTestId('erase-selection').boundingBox()).toEqual(anchoredSelection);
  await page.getByRole('button', { name: 'Delete selected area' }).last().click();

  await expect(page.getByRole('status')).toContainText('Selected area deleted');
  await expect
    .poll(async () => canvas.evaluate((element) => (element as HTMLCanvasElement).width))
    .toBe(widthBeforeErase);

  await page.getByLabel('Compare original').check();
  await page.getByLabel('Compare original').uncheck();

  await page.getByRole('button', { name: 'Add text' }).click();
  const textBounds = await canvas.boundingBox();
  if (!textBounds) {
    throw new Error('Editable canvas is not visible');
  }
  await page.mouse.click(textBounds.x + 40, textBounds.y + 40);
  const addTextDialog = page.getByRole('dialog', { name: 'Add text to this page' });
  await expect(addTextDialog).toBeVisible();
  await addTextDialog.getByLabel('Text').fill('Student name');
  await addTextDialog.getByRole('button', { name: 'Add text' }).click();
  await expect(addTextDialog).toBeHidden();
  expect(nativeDialogOpened).toBe(false);

  const saveRequest = page.waitForRequest('**/api/complete-pdf-review');
  await page.getByRole('button', { name: 'Save activity' }).click();
  const request = await saveRequest;
  expect(request.method()).toBe('POST');
  expect(request.postDataBuffer()?.toString()).toContain('page-1.png');
});