# Orca · Herdr edition

A fork of [Orca](https://github.com/stablyai/orca) whose left sidebar looks like
[Herdr](https://herdr.dev)'s default sidebar. Everything Orca's sidebar does still works the same
way. The upstream [README](./README.md) still applies to everything else.

## What changed

- **Sidebar style setting**: Settings → Appearance → _Sidebar style: Herdr / Orca_. Herdr is the
  default. With Orca selected, the sidebar renders exactly as upstream.
- **Herdr look**: Geist 13px, Herdr's dark palette (`#101114` sidebar, `#eeeeef` text,
  `#696a6d` dim, `#1f2125` lines) with a derived light palette. All of it is CSS variables scoped to
  `[data-sidebar-style='herdr']`, so tinted sidebars and plugin themes stay coherent. Rows are 30px
  with radius 8 and a flat selected wash, the avatars are 18px, and badges are small and dim.
- **Spaces**: the workspace list is titled _Spaces_. Machine rows (_This computer_, SSH and
  runtime hosts) sit under the title with workspace counts and online dots. Clicking one shows only
  that machine's workspaces; clicking it again shows all of them. Projects and worktrees keep Orca's
  grouping, main worktree first. Any non-project _group by_ keeps Orca's grouping, in Herdr styling.
- **Agents**: an Agents section lists every agent under _Needs you_, _Working_, _Done_ and _Idle_,
  with the agent's glyph, its workspace and elapsed time. Status shows as a blue spinner, an orange
  _Needs you_ pill, a green dot or a hollow ring. Click opens the agent, and the right-click menu is
  Orca's. The layers button opens Orca's full Agents view.
- **Status bar**: `machine · branch · N agents · N need you` (live agents) for the active workspace, below Orca’s
  toolbar.
- **Kept from Orca, restyled only**: sleep/wake and sleeping dim, archive, pin, delete, rename,
  nesting, drag and drop, context menus, PR/issue/MR badges (incl. merged), unread, checks, ports,
  group-by, filters, Tasks/Automations/Bots/Mobile, project headers and actions, keyboard
  navigation, search.
- **Auto-update is off.** Orca's release feed would replace this fork, so the updater never checks,
  downloads or installs. _Settings → General_ shows `Orca · Herdr edition <version>`, and so does the
  macOS About panel.
- The fork keeps Orca's `appId` (`com.stablyai.orca`) and user data, so it opens your existing
  workspaces and settings. Don't run it alongside a regular Orca install.

Every upstream file the fork touches is listed in [docs/herdr-fork/PATCHES.md](docs/herdr-fork/PATCHES.md).

## Screenshots

These come from the component fixture `sidebar/herdr/HerdrSidebar`, which renders Orca's real
workspace cards. The rows show a pinned active main worktree, a workspace that needs you, a merged
PR and an open PR (Orca's PR-state glyphs in the status lane), a nested child, a sleeping workspace, the Agents section and the status bar. Regenerate
them with
`pnpm fixtures:shot sidebar/herdr/HerdrSidebar --theme both --scale 2 --out docs/herdr-fork/screenshots`.

| Herdr, dark                                                                   | Herdr, light                                                                   | Orca style, dark                                                             |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| ![](docs/herdr-fork/screenshots/sidebar__herdr__HerdrSidebar--herdr.dark.png) | ![](docs/herdr-fork/screenshots/sidebar__herdr__HerdrSidebar--herdr.light.png) | ![](docs/herdr-fork/screenshots/sidebar__herdr__HerdrSidebar--orca.dark.png) |

## Install (macOS, Apple silicon)

1. Download `orca-herdr-macos-arm64.dmg` from a `herdr-v*` release, or from the
   _Herdr edition macOS build_ workflow run artifacts.
2. Drag _Orca_ to Applications.
3. The build is ad-hoc signed and not notarized. The first time, **right-click the app → Open** and
   confirm. If macOS still blocks it, run `xattr -dr com.apple.quarantine /Applications/Orca.app`.

Updates are manual: install the next release's DMG over the old one.

## Switching back to Orca's style

Settings → Appearance → _Sidebar style_ → **Orca**. This takes effect immediately and doesn't need
a restart. The setting is saved as `leftSidebarStyle` in Orca's settings.

## Building

```bash
pnpm install
pnpm build:release
node config/scripts/native-build/node-addons/ensure-native-runtime.mjs --runtime=electron
CSC_IDENTITY_AUTO_DISCOVERY=false pnpm exec electron-builder --config config/electron-builder.config.cjs \
  --mac dmg zip --arm64 --publish never \
  -c.mac.identity=- -c.mac.notarize=false -c.mac.hardenedRuntime=false
```

CI does the same in `.github/workflows/herdr-mac-build.yml`. It runs on pushes to `herdr`, on
`herdr-v*` tags (which also publish a release) and on manual dispatch. It also attaches dark and
light smoke screenshots of the sidebar.

A `checks` job (ubuntu-latest) gates the mac build. It runs `pnpm tc:web`, `pnpm tc:node`,
`pnpm tc:cli`, `pnpm lint` (changed-code steps diff against `v1.4.280`) and the unit tests in every
folder the fork touches: sidebar (incl. Herdr), settings appearance/updates, updater, GPU startup
(About), shared settings and `src/shared/herdr-edition`. A full typecheck needs more memory than a
16 GB dev box spares, so these run in CI rather than locally.

## Rebase policy

Once a week, rebase the fork onto upstream `main`:

```bash
git fetch upstream
git rebase upstream/main herdr
```

Conflicts should only show up in the files listed in `docs/herdr-fork/PATCHES.md`. Each edit is a
few lines; re-apply them by hand and keep that list current. Then run `pnpm check:changed` and push
a `herdr-v<orca-version>.<n>` tag to build and publish.

## Attribution

Herdr is licensed under Apache-2.0. See [NOTICE](./NOTICE).
