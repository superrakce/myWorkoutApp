import { expect, test } from '@playwright/test'

test('navigates a Calistree plan, a routine and an exercise on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/plans')
  await page.getByRole('button', { name: '繁中', exact: true }).click()
  await page.getByRole('link', { name: 'Calistree 訓練資料庫', exact: true }).click()
  await page.getByRole('searchbox').fill('居家入門')
  await page.getByRole('link', { name: '居家入門｜彈力帶、伏地挺身架與跳繩' }).click()
  await expect(page.getByText('6 週 · 每週 4 次')).toBeVisible()
  await page.getByRole('link', { name: 'Jump Rope Cardio · Intervals · Novice', exact: true }).click()
  await expect(page.getByText('25 分鐘')).toBeVisible()
  await page.getByRole('link', { name: '基本跳繩', exact: true }).click()
  await expect(page.getByRole('heading', { name: '基本跳繩', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '查看 Calistree 原始資料' })).toHaveAttribute('href', /^https:\/\/calistree\.app\/datasheet\//)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
