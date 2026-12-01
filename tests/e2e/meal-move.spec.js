import { test, expect } from '@playwright/test'

const food = 'Test toast'
const slot = (page, name) => page.locator(`[data-meal-slot="${name}"]`)
const handle = (page) => page.getByRole('button', { name: `Move ${food} to another meal` })

async function logBreakfast(page) {
  await page.goto('/#/nutrition')
  await page.getByRole('button', { name: 'Log a meal', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name', { exact: true }).fill(food)
  await dialog.getByLabel('Calories', { exact: true }).fill('125')
  await dialog.getByLabel('Carbs (g)', { exact: true }).fill('20')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(slot(page, 'breakfast')).toContainText(food)
}

async function center(locator) {
  const { x, y, width, height } = await locator.boundingBox()
  return { x: Math.round(x + width / 2), y: Math.round(y + height / 2) }
}

test('moves an existing food by mouse or by choosing a meal and persists it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await logBreakfast(page)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.meal-grid').evaluate((grid) => grid.scrollIntoView({ block: 'center' }))
  await handle(page).hover()
  const end = await center(slot(page, 'dinner').getByRole('heading'))
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 10 })
  await expect(slot(page, 'dinner')).toHaveClass(/meal-drop-target/)
  await page.mouse.up()
  await expect(slot(page, 'breakfast')).not.toContainText(food)
  await expect(slot(page, 'dinner')).toContainText('125 kcal')
  await expect(page.locator('.nutrition-metrics')).toContainText(/20\s*g/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('Moved Test toast to Dinner')
  await page.reload()
  await expect(slot(page, 'dinner')).toContainText(food)

  await handle(page).focus()
  await page.keyboard.press('Enter')
  const picker = page.getByRole('combobox', { name: `Move ${food} to another meal` })
  await expect(picker).toBeFocused()
  await picker.selectOption('lunch')
  await expect(slot(page, 'dinner')).not.toContainText(food)
  await expect(slot(page, 'lunch')).toContainText(food)
  await expect(page.getByRole('status')).toHaveText('Moved Test toast to Lunch')

  const lunch = await center(handle(page))
  await page.mouse.move(lunch.x, lunch.y)
  await page.mouse.down()
  await page.mouse.move(5, 5, { steps: 10 })
  await page.mouse.up()
  await expect(slot(page, 'lunch')).toContainText(food)
  await expect(picker).toHaveCount(0)
})

test.describe('phone touch dragging', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 600 } })

  test('scrolls to a lower meal while dragging an item with a finger', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch drag uses Chromium input events')
    await logBreakfast(page)
    await handle(page).scrollIntoViewIfNeeded()
    const start = await center(handle(page))
    const client = await page.context().newCDPSession(page)
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    const dinner = slot(page, 'dinner')
    const edge = { x: start.x, y: 565 }
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [edge] })
    await expect.poll(async () => (await dinner.boundingBox()).y).toBeLessThan(450)
    const target = await center(dinner.getByRole('heading'))
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [target] })
    await expect(dinner).toHaveClass(/meal-drop-target/)
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(dinner).toContainText(food)
    await expect(slot(page, 'breakfast')).not.toContainText(food)
  })
})
