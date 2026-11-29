// Herdr fork CI smoke: launch the packaged app hidden on a seeded profile, screenshot the sidebar dark + light.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { _electron as electron } from '@playwright/test'

const OVERALL_TIMEOUT_MS = 5 * 60_000
const startedAt = Date.now()
const log = (phase) =>
  console.log(
    `[smoke ${new Date().toISOString()} +${((Date.now() - startedAt) / 1000).toFixed(1)}s] ${phase}`
  )
const executablePath = resolve(
  process.env.ORCA_HERDR_APP ?? 'dist/mac-arm64/Orca.app/Contents/MacOS/Orca'
)
const outDir = resolve(process.env.ORCA_HERDR_SHOTS ?? 'herdr-smoke')
mkdirSync(outDir, { recursive: true })

let app = null
// Why a hard watchdog: a launch or wait that never settles must not hold the runner until the job limit.
const watchdog = setTimeout(() => {
  log(`watchdog: timed out after ${OVERALL_TIMEOUT_MS / 1000}s; killing the app`)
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

log('seed: start')
const userDataDir = realpathSync(mkdtempSync(join(tmpdir(), 'orca-herdr-smoke-')))
const profile = await completedOnboardingProfile()
log('seed: onboarding profile built')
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
  log('seed: sample repo with two worktrees created')
} catch (error) {
  log(`seed: sample workspaces skipped: ${error.message}`)
}
writeFileSync(join(userDataDir, 'orca-data.json'), `${JSON.stringify(profile, null, 2)}\n`)
log(`seed: profile written to ${userDataDir}`)

let page = null
let shot = 0
async function windowShot(label) {
  if (!page) {
    return
  }
  const path = join(outDir, `${String(++shot).padStart(2, '0')}-${label}.png`)
  log(`screenshot: ${label}`)
  await page
    .screenshot({ path, timeout: 20_000 })
    .then(() => log(`screenshot: ${label} saved`))
    .catch((error) => log(`screenshot: ${label} failed: ${error.message}`))
}

try {
  log('launch: start')
  // Why --user-data-dir: it is how upstream points an installed (packaged) app at a profile; the
  // ORCA_E2E_* home isolation is for unpackaged dev launches and stalled the packaged build.
  app = await electron.launch({
    executablePath,
    args: [`--user-data-dir=${userDataDir}`],
    env: { ...process.env, ORCA_BACKGROUND_LAUNCH: '1' },
    timeout: 120_000
  })
  log('launch: done')
  app.process().stdout?.on('data', (chunk) => process.stdout.write(`[app] ${chunk}`))
  app.process().stderr?.on('data', (chunk) => process.stdout.write(`[app:err] ${chunk}`))
  log('firstWindow: waiting')
  page = await app.firstWindow({ timeout: 120_000 })
  log('firstWindow: done')
  await windowShot('first-window')
  await page.setViewportSize({ width: 1280, height: 800 })
  log('wait: domcontentloaded')
  await page
    .waitForLoadState('domcontentloaded', { timeout: 30_000 })
    .then(() => log('wait: domcontentloaded done'))
    .catch((error) => log(`wait: domcontentloaded failed: ${error.message}`))
  await windowShot('loaded')
  const sidebar = page.locator('#workspace-list-region[data-sidebar-style="herdr"]')
  log('wait: herdr sidebar')
  const found = await sidebar
    .waitFor({ state: 'visible', timeout: 90_000 })
    .then(() => true)
    .catch(() => false)
  log(`wait: herdr sidebar ${found ? 'visible' : 'not found'}`)
  await windowShot('after-sidebar-wait')
  for (const colorScheme of ['dark', 'light']) {
    // Orca's default theme is "system", which follows prefers-color-scheme.
    await page.emulateMedia({ colorScheme })
    await page.waitForTimeout(800)
    await windowShot(`window-${colorScheme}`)
    if (found) {
      log(`screenshot: sidebar-${colorScheme}`)
      await sidebar
        .screenshot({ path: join(outDir, `sidebar-${colorScheme}.png`), timeout: 20_000 })
        .then(() => log(`screenshot: sidebar-${colorScheme} saved`))
        .catch((error) => log(`screenshot: sidebar-${colorScheme} failed: ${error.message}`))
    }
  }
  log(`done: herdr sidebar visible: ${found}; screenshots in ${outDir}`)
  process.exitCode = found ? 0 : 1
} catch (error) {
  log(`failed: ${error.message}`)
  await windowShot('failure')
  process.exitCode = 1
} finally {
  log('close: start')
  await Promise.race([
    app?.close().catch(() => {}),
    new Promise((done) => setTimeout(done, 20_000))
  ])
  try {
    app?.process().kill('SIGKILL')
  } catch {}
  log('close: done')
  clearTimeout(watchdog)
}
