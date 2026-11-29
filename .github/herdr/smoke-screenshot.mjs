// Herdr fork CI smoke: launch the packaged app hidden on a seeded profile, screenshot the sidebar dark + light.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { _electron as electron } from '@playwright/test'

const OVERALL_TIMEOUT_MS = 5 * 60_000
const executablePath = resolve(
  process.env.ORCA_HERDR_APP ?? 'dist/mac-arm64/Orca.app/Contents/MacOS/Orca'
)
const outDir = resolve(process.env.ORCA_HERDR_SHOTS ?? 'herdr-smoke')
mkdirSync(outDir, { recursive: true })

let app = null
// Why a hard watchdog: a launch or wait that never settles must not hold the runner until the job limit.
const watchdog = setTimeout(() => {
  console.error(`smoke timed out after ${OVERALL_TIMEOUT_MS / 1000}s; killing the app`)
  try {
    app?.process().kill('SIGKILL')
  } catch {}
  process.exit(1)
}, OVERALL_TIMEOUT_MS)

/** Upstream E2E's completed-onboarding profile, bundled from TypeScript so it never drifts. */
async function completedOnboardingProfile() {
  const result = await build({
    entryPoints: ['tests/e2e/desktop/electron-fixtures/e2e-completed-onboarding-profile.ts'],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent'
  })
  const source = Buffer.from(result.outputFiles[0].contents).toString('base64')
  const module = await import(`data:text/javascript;base64,${source}`)
  return module.getE2ECompletedOnboardingProfile()
}

/** A small git repo with two extra worktrees, so the sidebar has spaces to draw. */
function sampleRepo(root) {
  const repo = join(root, 'herdr-demo')
  const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'ignore' })
  mkdirSync(repo, { recursive: true })
  git('init', '-q', '-b', 'main')
  writeFileSync(join(repo, 'README.md'), '# herdr demo\n')
  git('add', '.')
  git('-c', 'user.name=Herdr CI', '-c', 'user.email=ci@invalid', 'commit', '-qm', 'init')
  for (const branch of ['sidebar-herdr-look', 'machine-rows']) {
    git('worktree', 'add', '-q', '-b', branch, join(root, `herdr-demo-${branch}`))
  }
  return repo
}

const userDataDir = realpathSync(mkdtempSync(join(tmpdir(), 'orca-herdr-smoke-')))
const homeDir = join(userDataDir, 'home')
mkdirSync(homeDir, { recursive: true, mode: 0o700 })
const profile = await completedOnboardingProfile()
try {
  profile.repos = [
    {
      id: 'herdr-demo',
      path: sampleRepo(join(userDataDir, 'repos')),
      displayName: 'herdr-demo',
      badgeColor: '#737373',
      addedAt: Date.now()
    }
  ]
} catch (error) {
  console.warn(`sample workspaces skipped: ${error.message}`)
}
writeFileSync(join(userDataDir, 'orca-data.json'), `${JSON.stringify(profile, null, 2)}\n`)

try {
  app = await electron.launch({
    executablePath,
    args: [],
    env: {
      ...process.env,
      ORCA_BACKGROUND_LAUNCH: '1',
      ORCA_E2E_HEADLESS: '1',
      ORCA_E2E_USER_DATA_DIR: userDataDir,
      ORCA_E2E_HOME_DIR: homeDir,
      HOME: homeDir,
      ORCA_DISABLE_MACOS_LOGIN_SHELL: '1'
    },
    timeout: 120_000
  })
  const page = await app.firstWindow({ timeout: 120_000 })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.waitForLoadState('domcontentloaded')
  const sidebar = page.locator('#workspace-list-region[data-sidebar-style="herdr"]')
  const found = await sidebar
    .waitFor({ state: 'visible', timeout: 90_000 })
    .then(() => true)
    .catch(() => false)
  for (const colorScheme of ['dark', 'light']) {
    // Orca's default theme is "system", which follows prefers-color-scheme.
    await page.emulateMedia({ colorScheme })
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(outDir, `window-${colorScheme}.png`), timeout: 30_000 })
    if (found) {
      await sidebar.screenshot({
        path: join(outDir, `sidebar-${colorScheme}.png`),
        timeout: 30_000
      })
    }
  }
  console.log(`herdr sidebar visible: ${found}`)
  console.log(`screenshots written to ${outDir}`)
  process.exitCode = found ? 0 : 1
} finally {
  await Promise.race([
    app?.close().catch(() => {}),
    new Promise((done) => setTimeout(done, 20_000))
  ])
  try {
    app?.process().kill('SIGKILL')
  } catch {}
  clearTimeout(watchdog)
}
