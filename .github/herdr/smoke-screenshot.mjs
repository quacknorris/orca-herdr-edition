// Herdr fork CI smoke: launch the packaged app hidden, wait for the main window, screenshot the sidebar dark + light.
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { _electron as electron } from '@playwright/test'

const executablePath = resolve(
  process.env.ORCA_HERDR_APP ?? 'dist/mac-arm64/Orca.app/Contents/MacOS/Orca'
)
const outDir = resolve(process.env.ORCA_HERDR_SHOTS ?? 'herdr-smoke')
mkdirSync(outDir, { recursive: true })

const app = await electron.launch({
  executablePath,
  args: [],
  env: { ...process.env, ORCA_BACKGROUND_LAUNCH: '1' },
  timeout: 120_000
})

try {
  const page = await app.firstWindow({ timeout: 120_000 })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.waitForLoadState('domcontentloaded')
  // First launch on a clean runner shows onboarding; skip it when a skip control exists.
  for (const name of [/skip/i, /not now/i, /later/i]) {
    const button = page.getByRole('button', { name }).first()
    if (await button.isVisible().catch(() => false)) {
      await button.click().catch(() => {})
    }
  }
  const sidebar = page.locator('#workspace-list-region')
  const found = await sidebar
    .waitFor({ state: 'visible', timeout: 60_000 })
    .then(() => true)
    .catch(() => false)
  for (const colorScheme of ['dark', 'light']) {
    // Orca's default theme is "system", which follows prefers-color-scheme.
    await page.emulateMedia({ colorScheme })
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(outDir, `window-${colorScheme}.png`) })
    if (found) {
      await sidebar.screenshot({ path: join(outDir, `sidebar-${colorScheme}.png`) })
    }
  }
  const style = await page
    .locator('[data-sidebar-style]')
    .first()
    .getAttribute('data-sidebar-style')
    .catch(() => null)
  console.log(`sidebar visible: ${found}; data-sidebar-style: ${style}`)
  console.log(`screenshots written to ${outDir}`)
} finally {
  await app.close().catch(() => {})
}
