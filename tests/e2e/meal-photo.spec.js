import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const estimate = {
  name: 'Rice and chicken',
  items: [
    { name: 'Rice', grams: 100, kcal: 150, protein: 3.3, carbs: 29, fat: 0.4 },
    { name: 'Chicken', grams: 80, kcal: 130, protein: 24, carbs: 0, fat: null },
  ],
  note: 'Portion estimated',
}
const photo = {
  name: 'synthetic.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGOs8FZngAEmBiSAmwMALwkA8kmeMW0AAAAASUVORK5CYII=',
    'base64',
  ),
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('form-locale', 'en'))
})

test('Puter is set up once and photo selection auto-analyzes editable, selectable foods', async ({
  page,
}) => {
  await page.setViewportSize({ width: 340, height: 780 })
  // Install the test double on every document, including a reload controlled by the service worker.
  await page.addInitScript((reply) => {
    window.puter = {
      auth: {
        isSignedIn: () => localStorage.getItem('mock-puter-signed-in') === 'yes',
        signIn: () => {
          if (!navigator.userActivation.isActive) throw Error()
          localStorage.setItem('mock-puter-signed-in', 'yes')
        },
        signOut: () => localStorage.removeItem('mock-puter-signed-in'),
      },
      ai: {
        chat: (messages, options) => {
          window.photoRequest = { messages, options }
          return { message: { content: JSON.stringify(reply) } }
        },
      },
    }
  }, estimate)

  await page.goto('./#/nutrition?new=1')
  await expect(page.getByLabel('Take a photo', { exact: true })).toBeDisabled()
  await expect(page.getByLabel('Choose a photo', { exact: true })).toBeDisabled()
  await page.getByRole('link', { name: 'Set up Puter in Settings' }).click()
  await page.getByRole('button', { name: 'Connect Puter', exact: true }).click()
  await expect(page.getByText('Puter connected', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Puter connected', { exact: true })).toBeVisible()

  await page.goto('./#/nutrition?new=1')
  await expect(page.getByLabel('Take a photo', { exact: true })).toHaveAttribute(
    'capture',
    'environment',
  )
  await page.getByLabel('Choose a photo', { exact: true }).setInputFiles(photo)
  const total = page.getByTestId('photo-totals')
  await expect(total).toContainText('280 kcal')
  await expect(total).toContainText('Fat (g) —')
  const riceRow = page
    .locator('.photo-item')
    .filter({ has: page.getByRole('checkbox', { name: 'Rice', exact: true }) })
  const layout = await riceRow.evaluate((row) => {
    const checkbox = row.querySelector('.photo-include input').getBoundingClientRect()
    const name = row.querySelector('.photo-include span').getBoundingClientRect()
    const unit = row.querySelector('.photo-weight span').getBoundingClientRect()
    const weight = row.querySelector('.photo-weight input').getBoundingClientRect()
    const metrics = row.querySelector('.photo-item-values')
    const items = [...metrics.children].map((child) => child.getBoundingClientRect())
    return {
      checkboxBeforeName:
        checkbox.right < name.left && checkbox.top < name.bottom && name.top < checkbox.bottom,
      unitBeforeInput:
        unit.right < weight.left && unit.top < weight.bottom && weight.top < unit.bottom,
      rowsOrdered: name.bottom <= weight.top && weight.bottom <= items[0].top,
      singleLine:
        items.every((item) => item.top < items[0].bottom && item.bottom > items[0].top) &&
        metrics.getBoundingClientRect().right <= row.getBoundingClientRect().right,
    }
  })
  expect(layout).toEqual({
    checkboxBeforeName: true,
    unitBeforeInput: true,
    rowsOrdered: true,
    singleLine: true,
  })
  const request = await page.evaluate(() => window.photoRequest)
  expect(request.options.model).toBe('gemini-3.1-flash-lite')
  expect(request.messages[0].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/)
  await expect(page.getByRole('combobox', { name: 'Food', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Calories', { exact: true })).toHaveCount(0)
  await expect(page.locator('.meal-row')).toHaveCount(0)

  await page.getByLabel('Weight for Rice (g)', { exact: true }).fill('200')
  await expect(total).toContainText('430 kcal')
  await page.getByRole('checkbox', { name: 'Chicken', exact: true }).uncheck()
  await expect(total).toContainText('300 kcal')
  await expect(total).toContainText('Protein (g) 6.6')
  await expect(total).toContainText('Carbs (g) 58')
  await expect(total).toContainText('Fat (g) 0.8')
  await page.getByRole('checkbox', { name: 'Rice', exact: true }).uncheck()
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Rice', exact: true }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.meal-row')).toContainText('300 kcal')
  await expect(page.locator('.meal-row')).not.toContainText('Chicken')
  await page.locator('.meal-row').getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByLabel('Protein (g)', { exact: true })).toHaveValue('6.6')
  await expect(page.getByLabel('Carbs (g)', { exact: true })).toHaveValue('58')
  await expect(page.getByLabel('Fat (g)', { exact: true })).toHaveValue('0.8')

  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Disconnect Puter', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Connect Puter', exact: true })).toBeEnabled()
  await page.goto('./#/nutrition?new=1')
  await expect(page.getByLabel('Choose a photo', { exact: true })).toBeDisabled()
})

test('choosing a catalog food shows nutrition for the actual weight', async ({ page }) => {
  await page.goto('./#/nutrition?new=1')
  const search = page.getByRole('textbox', { name: 'Search foods', exact: true })
  await search.fill('012401x')
  await page.getByRole('combobox', { name: 'Food', exact: true }).selectOption('cfct6-012401x')
  await search.fill('banana')
  await expect(page.getByRole('combobox', { name: 'Food', exact: true })).toHaveValue('cfct6-012401x')
  const macros = page.getByTestId('catalog-nutrients')
  await expect(macros).toContainText('Protein (g) · 2.6')
  await expect(macros).toContainText('Carbs (g) · 25.9')
  await expect(macros).toContainText('Fat (g) · 0.3')
  await page.getByLabel('Grams', { exact: true }).fill('200')
  await expect(macros).toContainText('Protein (g) · 5.2')
  await expect(macros).toContainText('Carbs (g) · 51.8')
  await expect(macros).toContainText('Fat (g) · 0.6')
  await expect(page.locator('.entry-total')).toContainText('232 kcal')
})

test('finds food in Traditional Chinese and saves the source nutrition snapshot', async ({ page }) => {
  await page.goto('./#/nutrition')
  await page.getByRole('button', { name: '繁中', exact: true }).click()
  await page.getByRole('button', { name: '記錄一餐', exact: true }).click()
  await page.getByRole('textbox', { name: '搜尋食物' }).fill('米飯 蒸')
  await page.getByRole('combobox', { name: '食物', exact: true }).selectOption('cfct6-012401x')
  await expect(page.getByRole('option', { name: /米飯（蒸，代表值）/ })).toHaveCount(1)
  await expect(page.getByText('請輸入可食部重量。')).toBeVisible()
  await page.getByLabel('克數', { exact: true }).fill('150')
  await page.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.meal-row').filter({ hasText: '米飯（蒸，代表值）' })).toContainText('174 kcal')

  await page.goto('./#/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '匯出完整備份', exact: true }).click()
  const backup = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(backup.data.meals).toMatchObject([{
    foodId: 'cfct6-012401x',
    source: 'china-food-composition-v6',
    kcal: 174,
    snapshot: { code: '012401x', kcal: 116, protein: 2.6, carbs: 25.9, fat: 0.3 },
  }])
})
