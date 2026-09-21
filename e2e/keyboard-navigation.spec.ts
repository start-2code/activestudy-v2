import { expect, Page, Request, test } from '@playwright/test';

const activityId = 'keyboard-navigation-regression';
const slides = [`/dir/uploads/${activityId}/images/page-1.png`, `/dir/uploads/${activityId}/images/page-2.png`];

const textField = (name: string, tabIndex: number, x: number) => ({
  type: 'Draggable',
  props: {
    tabIndex,
    score: 1,
    correctAnswers: [],
    position: { x, y: 0.1 },
    children: {
      type: 'TextField',
      props: {
        name,
        value: '',
        sx: { width: 180, height: 70, zoom: 1, pl: 1, pt: 1, pr: 1, pb: 1, backgroundColor: '#fff' },
      },
    },
  },
});

const selectField = (name: string, tabIndex: number) => ({
  type: 'Draggable',
  props: {
    tabIndex,
    score: 1,
    correctAnswers: [],
    position: { x: 0.4, y: 0.25 },
    children: {
      type: 'FormControl',
      props: {
        fullWidth: true,
        children: {
          type: 'Select',
          props: {
            name,
            value: '',
            children: [
              { type: 'MenuItem', props: { value: 'A', children: 'Option A' } },
              { type: 'MenuItem', props: { value: 'B', children: 'Option B' } },
            ],
            sx: { width: 180, backgroundColor: '#fff' },
          },
        },
      },
    },
  },
});

const checkboxGroup = (name: string, tabIndex: number) => ({
  type: 'Draggable',
  props: {
    tabIndex,
    score: 1,
    correctAnswers: [],
    position: { x: 0.1, y: 0.4 },
    children: {
      type: 'FormGroup',
      props: {
        name,
        row: true,
        children: [
          {
            type: 'FormControlLabel',
            props: { label: 'Choice A', value: 'A', control: { type: 'Checkbox' } },
          },
          {
            type: 'FormControlLabel',
            props: { label: 'Choice B', value: 'B', control: { type: 'Checkbox' } },
          },
        ],
        sx: { gap: 1, backgroundColor: '#fff' },
      },
    },
  },
});

const richTextField = (name: string, tabIndex: number) => ({
  type: 'Draggable',
  props: {
    tabIndex,
    score: 0,
    ungraded: true,
    correctAnswers: [],
    position: { x: 0.1, y: 0.1 },
    children: {
      type: 'RichTextField',
      props: {
        name,
        value: '',
        sx: { width: 320, height: 180, backgroundColor: '#fff' },
      },
    },
  },
});

const components = [
  [textField('third-field', 3, 0.65), checkboxGroup('second-field', 2), selectField('first-field', 1)],
  [textField('next-page-first-field', 4, 0.1)],
];

const componentName = (component: any) =>
  component.props.children.props.name || component.props.children.props.children?.props?.name;

async function mockActivity(page: Page, role: 'student' | 'teacher', initialComponents = components) {
  let persistedComponents = structuredClone(initialComponents);

  await page.route('**/api/config', (route) => route.fulfill({ json: { success: true } }));
  await page.route('**/api/me', (route) => route.fulfill({ json: { data: { role } } }));
  await page.route('**/api/uploads', (route) =>
    route.fulfill({
      json: { success: true, data: [{ dir: `uploads/${activityId}`, files: slides }] },
    })
  );
  await page.route(`**/api/components/${activityId}`, async (route) => {
    if (route.request().method() === 'POST') {
      persistedComponents = route.request().postDataJSON();
      await route.fulfill({ json: { success: true, data: persistedComponents } });
      return;
    }

    await route.fulfill({ json: { success: true, data: persistedComponents } });
  });
  await page.route('**/dir/uploads/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1131"></svg>',
    })
  );

  return () => persistedComponents;
}

async function expectConfiguredKeyboardFlow(page: Page) {
  const canvas = page.getByTestId('activity-canvas');
  const firstField = canvas.locator('[role="button"][tabindex="1"]');
  const secondField = canvas.getByRole('checkbox', { name: 'Choice A' });
  const secondChoice = canvas.getByRole('checkbox', { name: 'Choice B' });
  const thirdField = canvas.locator('textarea[name="third-field"]');
  const nextPageField = canvas.locator('textarea[name="next-page-first-field"]');

  await expect(firstField).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(secondField).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(secondChoice).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(thirdField).toBeFocused();

  await thirdField.pressSequentially('Page one answer');
  await expect(thirdField).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByText('2 of 2')).toBeVisible();
  await expect(nextPageField).toBeFocused();

  await nextPageField.pressSequentially('Page two answer');
  await expect(nextPageField).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByText('1 of 2')).toBeVisible();
  await expect(firstField).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(page.getByText('2 of 2')).toBeVisible();
  await expect(nextPageField).toBeFocused();
  await expect(nextPageField).toHaveValue('Page two answer');
}

test('student follows configured tab order and wraps across pages', async ({ page }) => {
  await mockActivity(page, 'student');
  await page.goto(`/uploads/${activityId}`);

  await expect(page.getByText('Student', { exact: true })).toBeVisible();
  await expectConfiguredKeyboardFlow(page);
});

test('teacher student-preview follows configured tab order and wraps across pages', async ({ page }) => {
  await mockActivity(page, 'teacher');
  await page.goto(`/uploads/${activityId}`);

  await page.getByRole('button', { name: 'View as student' }).click();
  await expect(page.getByText('Student preview', { exact: true })).toBeVisible();
  await expectConfiguredKeyboardFlow(page);
});

test('student can choose an option from a select menu', async ({ page }) => {
  await mockActivity(page, 'student');
  await page.goto(`/uploads/${activityId}`);

  const canvas = page.getByTestId('activity-canvas');
  const select = canvas.locator('[role="button"][tabindex="1"]');

  await expect(select).toHaveText('');
  await select.click();
  await expect(select).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('option', { name: 'Option B' }).click();
  await expect(select).toHaveText('Option B');
});

test('teacher can rename, add, and delete select menu options', async ({ page }) => {
  await mockActivity(page, 'teacher');
  await page.goto(`/uploads/${activityId}`);

  const canvas = page.getByTestId('activity-canvas');
  const select = canvas.locator('[role="button"][tabindex="1"]');
  await page.waitForTimeout(1100);
  await select
    .locator('xpath=ancestor::div[contains(@class, "Resizable")][1]/parent::div')
    .dispatchEvent('dblclick');

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Options', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Option 1' })).toHaveValue('Option A');
  await expect(dialog.getByRole('textbox', { name: 'Option 2' })).toHaveValue('Option B');

  await dialog.getByRole('textbox', { name: 'Option 1' }).fill('Red');
  await dialog.getByRole('button', { name: 'Add option after 2' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Option 3' })).toHaveValue('Option 3');
  await dialog.getByRole('textbox', { name: 'Option 3' }).fill('Blue');
  await dialog.getByRole('button', { name: 'Delete option 2' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Option 1' })).toHaveValue('Red');
  await expect(dialog.getByRole('textbox', { name: 'Option 2' })).toHaveValue('Blue');

  await dialog.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'View as student' }).click();
  await select.click();
  await expect(page.getByRole('option', { name: 'Red' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Blue' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Option B' })).toHaveCount(0);
});

test('teacher can add an element after an empty page and reload safely', async ({ page }) => {
  const getPersistedComponents = await mockActivity(page, 'teacher', []);
  await page.goto(`/uploads/${activityId}`);
  await page.waitForTimeout(1100);

  await page.getByText('2', { exact: true }).locator('../..').click();
  const saveRequest = page.waitForRequest(
    (request: Request) =>
      request.method() === 'POST' && new URL(request.url()).pathname === `/api/components/${activityId}`
  );
  await page.getByRole('button', { name: 'Insert' }).click();
  await page.getByText('Text Area', { exact: true }).click();
  await saveRequest;

  await expect(page.getByTestId('activity-canvas').getByRole('textbox')).toBeVisible();
  await expect
    .poll(() => getPersistedComponents().map((pageComponents: any[]) => pageComponents?.length))
    .toEqual([0, 1]);

  await page.reload();
  await page.getByText('2', { exact: true }).locator('../..').click();
  await expect(page.getByTestId('activity-canvas').getByRole('textbox')).toBeVisible();
});

test('teacher tab-order edits are saved and survive a reload', async ({ page }) => {
  const getPersistedComponents = await mockActivity(page, 'teacher');
  await page.goto(`/uploads/${activityId}`);

  await expect(page.getByText('Teacher', { exact: true })).toBeVisible();
  const teacherCanvas = page.getByTestId('activity-canvas');
  const teacherText = teacherCanvas.locator('textarea[name="third-field"]');
  await expect(teacherText).toBeVisible();
  await page.waitForTimeout(1100);

  await teacherText.dblclick();
  const tabOrder = page.getByLabel('Tab order');
  await tabOrder.fill('1');
  await expect(tabOrder).toHaveValue('1');

  const saveRequest = page.waitForRequest(
    (request: Request) =>
      request.method() === 'POST' && new URL(request.url()).pathname === `/api/components/${activityId}`
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await saveRequest;

  await expect
    .poll(() =>
      getPersistedComponents()
        .flat()
        .map((component: any) => [componentName(component), component.props.tabIndex])
    )
    .toEqual([
      ['third-field', 1],
      ['second-field', 3],
      ['first-field', 2],
      ['next-page-first-field', 4],
    ]);

  await page.reload();
  await expect(page.getByTestId('activity-canvas').locator('textarea[name="third-field"]')).toBeVisible();
  await page
    .locator('button')
    .filter({ has: page.locator('[data-testid="ChevronLeftIcon"]') })
    .last()
    .click();
  await page.getByRole('button', { name: 'View as student' }).click();

  const canvas = page.getByTestId('activity-canvas');
  const text = canvas.locator('textarea[name="third-field"]');
  const firstCheckbox = canvas.getByRole('checkbox', { name: 'Choice A' });
  const secondCheckbox = canvas.getByRole('checkbox', { name: 'Choice B' });
  const select = canvas.locator('[role="button"][tabindex="2"]');
  const nextPageField = canvas.locator('textarea[name="next-page-first-field"]');

  await text.focus();
  await page.keyboard.press('Tab');
  await expect(select).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(firstCheckbox).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(secondCheckbox).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByText('2 of 2')).toBeVisible();
  await expect(nextPageField).toBeFocused();
});

test('student focus starts in the rich-text editor and follows tab order', async ({ page }) => {
  await mockActivity(page, 'student', [
    [richTextField('reflection', 1), textField('follow-up', 2, 0.6)],
  ]);
  await page.goto(`/uploads/${activityId}`);

  const canvas = page.getByTestId('activity-canvas');
  const editor = canvas.locator('[data-rich-text-editor] [data-activity-rich-text="true"]');
  const followUp = canvas.locator('textarea[name="follow-up"]');

  await expect(editor).toBeFocused();
  await editor.pressSequentially('A formatted response');
  await expect(editor).toBeFocused();
  await editor.press('Tab');
  await expect(followUp).toBeFocused();
  await followUp.pressSequentially('A plain response');
  await expect(followUp).toBeFocused();
  await followUp.press('Tab');
  await expect(editor).toBeFocused();
  await expect(editor).toHaveText('A formatted response');
  await expect(followUp).toHaveValue('A plain response');
});
