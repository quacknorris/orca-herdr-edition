# Syncing the Herdr edition with a new Orca release

The fork is a stack of `herdr` commits on top of an upstream release tag. Current base: `v1.4.284`.
In the steps below, `OLD` is the current base tag and `NEW` is the release you are moving to.

## 1. Rebase

```bash
git fetch upstream --tags
git switch quacknorris/herdr-sidebar
git status --short                      # must be clean
git rebase --onto NEW OLD
```

Resolve each conflict like this:

- **Keep every upstream change.** Re-apply only the Herdr edit described for that file in
  [PATCHES.md](PATCHES.md), on top of upstream's new code.
- **Settings composition** (`src/shared/settings/global-settings-base.ts`): keep upstream's new
  imports and `&` members, and add `HerdrSidebarSettings` as one more member.
- **Sidebar header** (`sidebar/chrome/SidebarHeader.tsx`): keep upstream's title logic and branch to
  `herdr.sidebar.spaces` only after upstream's own special cases.
- **`use-section-rows.ts` and other files the fork no longer edits**: take upstream
  (`git checkout --ours <file>` during a rebase).
- **Locale catalogs** (`src/renderer/src/i18n/locales/*.json`): take upstream
  (`git checkout --ours src/renderer/src/i18n/locales/`). Then delete
  `settings.general.about.version` and
  `auto.components.settings.GeneralUpdateSettingsSection.ceb579abaf` from every catalog, if they are
  still there. Then run:

  ```bash
  pnpm run sync:localization-catalog
  pnpm run sync:localization-runtime-catalog
  ```

  The first command puts the `herdr.*` strings back into `en.json`. If upstream changed the About or
  update copy, check which keys the Herdr edits now replace with
  `pnpm verify:localization-extraction`.

- Continue each step with `git add <files> && GIT_EDITOR=true git rebase --continue`.

If upstream renamed or moved a sidebar or settings API the Herdr code uses, fix it in
`src/renderer/src/components/sidebar/herdr/` rather than in upstream files.

## 2. Bump the base references

Replace `OLD` with `NEW` in:

- `.github/workflows/herdr-mac-build.yml`: `ORCA_CODE_QUALITY_BASE`
- `README-HERDR.md`: the changed-code base and the "currently based on" line
- this file: "Current base"

Find any you missed with `git grep -n "OLD" -- .github docs/herdr-fork README-HERDR.md`.
`package.json` comes from upstream, so the version is already right.

## 3. Check

On a machine with 16 GB or less, do not run `pnpm tc:node`, `pnpm tc:cli`, `pnpm check:changed`
or the full suite: they run out of memory. CI runs them. Locally, run each command with `timeout`:

```bash
timeout 900 pnpm tc:web
timeout 900 pnpm test src/renderer/src/components/sidebar/herdr/ --maxWorkers=1
for s in check:dead-classes check:focus-read-ratchet check:recurring-timer-ratchet \
         check:host-list-render-ratchet verify:localization-catalogs verify:localization-extraction; do
  timeout 600 pnpm -s run "$s" || echo "FAILED: $s"
done
```

Optionally, re-shoot the fixture and compare it with `docs/herdr-fork/screenshots/`:

```bash
timeout 900 pnpm fixtures:shot sidebar/herdr/HerdrSidebar --theme both --scale 2 --out docs/herdr-fork/screenshots
```

## 4. Publish

Commit the reference bumps as `chore(herdr): sync with Orca NEW`. Then push the branch with
`--force-with-lease`. The `checks` job runs typecheck web/node/cli, `pnpm lint` and the touched-area
tests, and gates the macOS build. Once it passes, tag `herdr-vNEW.<n>` to publish a release.
