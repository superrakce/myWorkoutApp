import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'

const estimate = {
  name: 'Photo rice bowl',
  items: [{ name: 'Rice', grams: 100, kcal: 150 }],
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

async function openPhoto(page, provider) {
  await page.addInitScript(() => localStorage.setItem('form-locale', 'en'))
  await page.goto('./#/nutrition?new=1')
  await page.getByRole('button', { name: 'Analyze a meal photo' }).click()
  await page.getByLabel('AI provider').selectOption(provider)
}

async function applyEstimate(page) {
  await page.getByLabel('Choose a photo', { exact: true }).setInputFiles(photo)
  await page.getByRole('button', { name: 'Analyze photo', exact: true }).click()
  await expect(page.getByText('Rice · 100 g · 150 kcal')).toBeVisible()
  await expect(page.locator('.meal-row')).toHaveCount(0)
  await page.getByRole('button', { name: 'Use estimate' }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(estimate.name)
  await page.getByLabel('Calories', { exact: true }).fill('175')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.meal-row')).toContainText('175 kcal')
}

test('Puter uses a user-initiated authorization and applies a photo estimate without auto-saving', async ({
  page,
}) => {
  await page.route('https://js.puter.com/v2/', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body:
        'window.puter={auth:{isSignedIn:()=>window.authorized===true,signIn:()=>{window.authorized=true;window.clicked=navigator.userActivation.isActive}},ai:{chat:(messages,options)=>{window.photoRequest={messages,options};return {message:{content:' +
        JSON.stringify(JSON.stringify(estimate)) +
        '}}}}}',
    }),
  )
  await openPhoto(page, 'puter')
  await page.getByRole('button', { name: 'Connect provider' }).click()
  await expect(page.getByText('AI connected')).toBeVisible()
  await applyEstimate(page)
  expect(await page.evaluate(() => window.clicked)).toBe(true)
  const request = await page.evaluate(() => window.photoRequest)
  expect(request.options.model).toBe('gemini-3.1-flash-lite')
  expect(request.messages[0].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/)
})

test('OpenRouter exchanges the matched PKCE callback and sends a photo with an in-memory key', async ({
  page,
  context,
}) => {
  let challenge
  let exchanges = 0
  await context.route(
    (url) => url.origin === 'https://openrouter.ai' && url.pathname === '/auth',
    (route) => {
      const url = new URL(route.request().url())
      challenge = url.searchParams.get('code_challenge')
      expect(url.searchParams.get('code_challenge_method')).toBe('S256')
      const target = new URL(url.searchParams.get('callback_url'))
      expect(target.searchParams.get('formPhoto')).toMatch(/^[\w-]{32}$/)
      target.searchParams.set('code', 'test-code')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script>location.replace(' + JSON.stringify(target.href) + ')</script>',
      })
    },
  )
  // Stub fetch after the cross-site navigation so the WebKit process swap cannot bypass the test route.
  await page.exposeFunction('photoApiFixture', (url, request) => {
    const body = JSON.parse(request.body)
    if (url.endsWith('/auth/keys')) {
      exchanges++
      expect(body.code).toBe('test-code')
      expect(createHash('sha256').update(body.code_verifier).digest('base64url')).toBe(challenge)
      return { key: 'mock-ai-key' }
    }
    expect(request.headers.Authorization).toBe('Bearer mock-ai-key')
    expect(body.model).toBe('google/gemma-4-31b-it:free')
    expect(body.messages[0].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/)
    return { choices: [{ message: { content: JSON.stringify(estimate) } }] }
  })
  await page.addInitScript(() => {
    const original = window.fetch.bind(window)
    window.fetch = async (url, init) => {
      if (
        url !== 'https://openrouter.ai/api/v1/auth/keys' &&
        url !== 'https://openrouter.ai/api/v1/chat/completions'
      ) {
        return original(url, init)
      }
      const response = await window.photoApiFixture(url, { headers: init.headers, body: init.body })
      return Response.json(response)
    }
  })
  await openPhoto(page, 'openrouter')
  await page.getByRole('button', { name: 'Connect provider' }).click()
  await expect(page.getByText('AI connected')).toBeVisible()
  await expect(page).toHaveURL(/\/#\/nutrition$/)
  expect(exchanges).toBe(1)
  expect(
    await page.evaluate(() =>
      [JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join(),
    ),
  ).not.toMatch(/mock-ai-key|form-openrouter-pkce/)
  await applyEstimate(page)
  await page.goto('./?formPhoto=unsolicited&code=invalid')
  await expect(page.getByRole('alert').filter({ hasText: 'authorization return' })).toBeVisible()
  expect(exchanges).toBe(1)
})
