# Herdr edition: upstream files touched

Fork-only code lives in `src/renderer/src/components/sidebar/herdr/`, `src/shared/herdr-edition/`,
`src/main/updater/herdr-edition-updates.ts`, `.github/herdr/` and
`.github/workflows/herdr-mac-build.yml`. Every upstream file the fork edits is listed below.
Keep these edits tiny; on a rebase conflict, re-apply them by hand.

| File                                                                                 | Why                                                                                                                                                         |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/renderer/src/components/sidebar/index.tsx`                                      | Imports `herdr-sidebar-slots`, sets `data-sidebar-style="herdr"` on the root, mounts the machine rows, Agents section and status bar when Herdr is selected |
| `src/renderer/src/components/sidebar/chrome/SidebarHeader.tsx`                       | Titles the list "Spaces" in Herdr style                                                                                                                     |
| `src/renderer/src/assets/main.css`                                                   | Imports `herdr-utilities.css`, so the Herdr component classes are Tailwind utilities                                                                        |
| `src/shared/settings/global-settings-base.ts`                                        | Composes `HerdrSidebarSettings` (`leftSidebarStyle`) into `GlobalSettings`                                                                                  |
| `src/shared/settings/default-global-settings.ts`                                     | Defaults `leftSidebarStyle` to `'herdr'`                                                                                                                    |
| `src/renderer/src/components/settings/appearance/AppearanceWindowSidebarSection.tsx` | Renders the "Sidebar style: Herdr / Orca" control                                                                                                           |
| `src/renderer/src/components/settings/appearance/appearance-sidebar-search.ts`       | Makes the control findable by "herdr" and "style" in Settings search                                                                                        |
| `src/renderer/src/components/settings/updates/GeneralUpdateSettingsSection.tsx`      | Description says auto-update is off                                                                                                                         |
| `src/renderer/src/components/settings/updates/UpdateStatusRow.tsx`                   | Shows "Orca · Herdr edition <version>" instead of "Orca <version>"                                                                                          |
| `src/renderer/src/i18n/locales/*.json`                                               | Adds the `herdr.*` strings to `en.json` and drops the two About/update keys the edition no longer shows from every catalog                                  |
| `src/main/startup/gpu-recovery/gpu-lifecycle.ts`                                     | Native About panel names the app "Orca · Herdr edition"                                                                                                     |
| `src/main/updater/lifecycle/updater-setup.ts`                                        | `isUpdaterActive()` gate: never configures electron-updater                                                                                                 |
| `src/main/updater/lifecycle/updater-scheduling.ts`                                   | Same gate: no background update checks; exposes `updaterActive()` to `UpdaterSetup`                                                                         |
| `src/main/updater/lifecycle/updater-menu-checks.ts`                                  | Same gate: manual checks report "up to date" without contacting Orca's feed                                                                                 |
| `src/main/updater/lifecycle/updater-remote-status.ts`                                | Same gate: remote servers see this build as non-updatable                                                                                                   |
| `src/main/updater/nudges/updater-nudge.ts`                                           | Same gate: no update nudges                                                                                                                                 |
| `src/main/updater/releases/updater-build-selection.ts`                               | Same gate: no pinned-build installs                                                                                                                         |
| `config/scripts/component-fixtures/fixture-page-runner.mjs`                          | Grows the capture viewport for fixtures taller than 900px (the Herdr sidebar fixture); otherwise shots were cut at the bottom                               |
| `.gitignore`                                                                         | Allows `docs/herdr-fork/` (patch list and screenshots) past the `docs/**` ignore                                                                            |

`appId` (`com.stablyai.orca`) and the userData directory are unchanged, so the fork shares
settings and workspaces with an Orca install. Don't run both at once.
