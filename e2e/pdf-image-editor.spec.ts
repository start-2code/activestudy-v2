import { expect, test } from '@playwright/test';
import sharp from 'sharp';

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

  await page.goto('/dashboard');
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

  const initialBounds = await canvas.boundingBox();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await canvas.boundingBox())?.width || 0).toBeGreaterThan(initialBounds?.width || 0);

  const widthBeforeErase = await canvas.evaluate((element) => (element as HTMLCanvasElement).width);
  await page.getByRole('button', { name: 'Delete selected area' }).click();
  const cropBounds = await canvas.boundingBox();
  if (!cropBounds) {
    throw new Error('Editable canvas is not visible');
  }
  await page.mouse.move(cropBounds.x + 30, cropBounds.y + 30);
  await page.mouse.down();
  await page.mouse.move(cropBounds.x + 140, cropBounds.y + 140);
  await page.mouse.up();
  const anchoredSelection = await page.getByTestId('erase-selection').boundingBox();
  await page.mouse.move(cropBounds.x + 80, cropBounds.y + 80);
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

  const textObject = page.getByRole('button', { name: 'Text: Student name, selected' });
  await expect(textObject).toBeVisible();
  const textObjectBounds = await textObject.boundingBox();
  if (!textObjectBounds) {
    throw new Error('Added text is not selectable');
  }
  await page.mouse.move(textObjectBounds.x + textObjectBounds.width / 2, textObjectBounds.y + textObjectBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    textObjectBounds.x + textObjectBounds.width / 2 + 30,
    textObjectBounds.y + textObjectBounds.height / 2 + 20
  );
  await page.mouse.up();
  const movedTextBounds = await textObject.boundingBox();
  expect(movedTextBounds?.x).toBeGreaterThan(textObjectBounds.x);
  const textPositionBeforeRotation = await textObject.evaluate((element) => ({
    left: getComputedStyle(element).left,
    top: getComputedStyle(element).top,
  }));
  await page.getByRole('button', { name: 'Rotate selected text right' }).click();
  await expect(textObject.locator('span')).toHaveCSS('transform', /matrix/);
  await expect
    .poll(() =>
      textObject.evaluate((element) => ({
        left: getComputedStyle(element).left,
        top: getComputedStyle(element).top,
      }))
    )
    .toEqual(textPositionBeforeRotation);
  const rotatedTextPreview = await sharp(await textObject.screenshot()).removeAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  let redPreviewPixels = 0;
  for (let offset = 0; offset < rotatedTextPreview.data.length; offset += rotatedTextPreview.info.channels) {
    const red = rotatedTextPreview.data[offset];
    const green = rotatedTextPreview.data[offset + 1];
    const blue = rotatedTextPreview.data[offset + 2];
    if (red > 120 && red > green * 1.5 && red > blue * 1.5) {
      redPreviewPixels++;
    }
  }
  expect(redPreviewPixels).toBeGreaterThan(10);

  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas is unavailable');
    }
    context.fillStyle = '#00c850';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((value) => (value ? resolve(value) : reject(new Error('Unable to create test image'))), 'image/png')
    );
    const image = new File([blob], 'clipboard-image.png', { type: 'image/png' });
    const clipboardData = new DataTransfer();
    clipboardData.items.add(image);
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(pasteEvent, 'clipboardData', { value: clipboardData });
    window.dispatchEvent(pasteEvent);
  });

  await expect(page.getByText('Image pasted. Drag it to reposition or use the corner handle to resize.')).toBeVisible();
  const pastedImage = page.getByRole('button', { name: 'Pasted image, selected' });
  await expect(pastedImage).toBeVisible();
  await pastedImage.scrollIntoViewIfNeeded();
  const imageBounds = await pastedImage.boundingBox();
  if (!imageBounds) {
    throw new Error('Pasted image is not selectable');
  }
  const imageLeft = await pastedImage.evaluate((element) => parseFloat(getComputedStyle(element).left));
  await page.mouse.move(imageBounds.x + imageBounds.width / 2, imageBounds.y + imageBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(imageBounds.x + imageBounds.width / 2 + 25, imageBounds.y + imageBounds.height / 2 + 15, {
    steps: 5,
  });
  await page.mouse.up();
  await expect
    .poll(() => pastedImage.evaluate((element) => parseFloat(getComputedStyle(element).left)))
    .toBeGreaterThan(imageLeft);
  await expect(page.getByRole('button', { name: 'Rotate selected text left' })).toBeDisabled();
  const resizeHandle = page.getByLabel('Resize pasted image');
  await expect(resizeHandle).toBeVisible();
  await resizeHandle.scrollIntoViewIfNeeded();
  const resizeHandleBounds = await resizeHandle.boundingBox();
  const imageWidthBeforeResize = (await pastedImage.boundingBox())?.width || 0;
  if (!resizeHandleBounds) {
    throw new Error('Pasted image resize handle is not visible');
  }
  await page.mouse.move(
    resizeHandleBounds.x + resizeHandleBounds.width / 2,
    resizeHandleBounds.y + resizeHandleBounds.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    resizeHandleBounds.x + resizeHandleBounds.width / 2 + 50,
    resizeHandleBounds.y + resizeHandleBounds.height / 2 + 30,
    { steps: 5 }
  );
  await page.mouse.up();
  await expect.poll(async () => (await pastedImage.boundingBox())?.width || 0).toBeGreaterThan(imageWidthBeforeResize);
  const resizedImagePreview = await sharp(await pastedImage.screenshot()).removeAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  let greenPreviewPixels = 0;
  for (let offset = 0; offset < resizedImagePreview.data.length; offset += resizedImagePreview.info.channels) {
    const red = resizedImagePreview.data[offset];
    const green = resizedImagePreview.data[offset + 1];
    const blue = resizedImagePreview.data[offset + 2];
    if (green > 140 && green > red * 2 && green > blue * 1.5) {
      greenPreviewPixels++;
    }
  }
  expect(greenPreviewPixels).toBeGreaterThan(100);
  await pastedImage.focus();
  const keyboardMoveStart = await pastedImage.evaluate((element) => parseFloat(getComputedStyle(element).left));
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(() => pastedImage.evaluate((element) => parseFloat(getComputedStyle(element).left)))
    .toBeGreaterThan(keyboardMoveStart);

  const saveRequest = page.waitForRequest('**/api/complete-pdf-review');
  await page.getByRole('button', { name: 'Save activity' }).click();
  const request = await saveRequest;
  expect(request.method()).toBe('POST');
  const requestBody = request.postDataBuffer();
  expect(requestBody?.toString()).toContain('page-1.png');
  if (!requestBody) {
    throw new Error('Edited page was not uploaded');
  }
  const pngStart = requestBody.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const pngEndMarker = Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  const pngEnd = requestBody.indexOf(pngEndMarker, pngStart);
  expect(pngStart).toBeGreaterThan(-1);
  expect(pngEnd).toBeGreaterThan(pngStart);
  const exportedPage = requestBody.subarray(pngStart, pngEnd + pngEndMarker.length);
  const { data: pixels, info } = await sharp(exportedPage).raw().toBuffer({ resolveWithObject: true });
  let coloredPixels = 0;
  for (let offset = 0; offset < pixels.length; offset += info.channels) {
    if (pixels[offset] < 245 || pixels[offset + 1] < 245 || pixels[offset + 2] < 245) {
      coloredPixels++;
    }
  }
  expect(coloredPixels).toBeGreaterThan(100);
});