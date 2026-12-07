// @vitest-environment happy-dom

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ConfirmationDialogContext } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAppStore } from '@/store'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import { WORKTREE_CARD_PROPERTIES } from '../../../../../shared/worktree/row-display/card-properties'
import WorktreeCard from '../workspace-card/surface/WorktreeCard'
import {
  FIXTURE_REPO,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from '../worktree-card-slot-fixture-seeds'
import { seedHerdrBranchReviews, type HerdrBranchReviewSeed } from './herdr-branch-review-seed'

// The Herdr edition only restyles: Orca's rows must keep every affordance inside the Herdr scope.
const NOW = Date.UTC(2026, 10, 27, 12)
const REPO = {
  ...FIXTURE_REPO,
  gitRemoteIdentity: {
    canonicalKey: 'github.com/example/sample',
    remoteName: 'origin',
    remoteUrl: 'https://github.com/example/sample.git'
  }
}
const declineConfirmation = async (): Promise<boolean> => false

afterEach(() => {
  cleanup()
  useAppStore.setState(useAppStore.getInitialState(), true)
})

function renderHerdrCard(
  seed: WorkspaceSeed,
  opts: { isPinned?: boolean; pr?: Omit<HerdrBranchReviewSeed, 'worktree'> } = {}
): HTMLElement {
  useAppStore.setState({ settings: getDefaultSettings('/home/test') })
  seedWorkspaces([seed], NOW)
  const worktree = { ...makeWorktree(seed, NOW), isPinned: opts.isPinned === true }
  useAppStore.setState({ repos: [REPO], worktreeCardProperties: [...WORKTREE_CARD_PROPERTIES] })
  if (opts.pr) {
    seedHerdrBranchReviews(REPO, [{ worktree, ...opts.pr }], NOW)
  }
  return render(
    <ConfirmationDialogContext.Provider value={declineConfirmation}>
      <TooltipProvider>
        <div data-sidebar-style="herdr">
          <WorktreeCard
            worktree={worktree}
            repo={REPO}
            isActive={false}
            nativeDragEnabled={false}
          />
        </div>
      </TooltipProvider>
    </ConfirmationDialogContext.Provider>
  ).container
}

async function openCardMenu(container: HTMLElement): Promise<ReturnType<typeof within>> {
  const title = container.querySelector('[data-worktree-title-inline-rename]')
  expect(title).not.toBeNull()
  fireEvent.contextMenu(title!)
  return within(await screen.findByRole('menu'))
}

it('keeps the merged PR state, the unread alert and the pin/sleep/delete menu on a Herdr row', async () => {
  const container = renderHerdrCard(
    {
      id: 'wt-merged',
      name: 'merged-work',
      agents: [{ agentType: 'claude', state: 'done', minutesAgo: 3 }],
      manualUnread: true
    },
    { isPinned: true, pr: { number: 4821, state: 'merged' } }
  )
  expect(within(container).getByRole('link', { name: 'PR: Merged' })).toBeTruthy()
  const title = container.querySelector<HTMLElement>('[data-worktree-title-inline-rename]')
  expect(within(title!).getByText('Unread:')).toBeTruthy()
  const menu = await openCardMenu(container)
  for (const name of [/^Sleep$/, /^Unpin$/, /^Mark Read$/, /^Delete/, /^Edit Details/]) {
    expect(menu.getByRole('menuitem', { name })).toBeTruthy()
  }
})

it('keeps the open PR state on a Herdr row', () => {
  const container = renderHerdrCard(
    {
      id: 'wt-open',
      name: 'open-work',
      agents: [{ agentType: 'codex', state: 'done', minutesAgo: 3 }]
    },
    { pr: { number: 4830, state: 'open' } }
  )
  expect(within(container).getByRole('link', { name: 'PR checks: Passing' })).toBeTruthy()
})

it('keeps the sleeping dim and offers Pin on an unpinned sleeping Herdr row', async () => {
  const container = renderHerdrCard({ id: 'wt-asleep', name: 'asleep', agents: [] })
  expect(container.querySelector('[data-worktree-sleeping-dim]')).not.toBeNull()
  expect((await openCardMenu(container)).getByRole('menuitem', { name: /^Pin$/ })).toBeTruthy()
})

it('never hides upstream sidebar content from the Herdr stylesheet', () => {
  const css = readFileSync(join(__dirname, 'herdr-sidebar.css'), 'utf8')
  const utilities = readFileSync(join(__dirname, 'herdr-utilities.css'), 'utf8')
  for (const sheet of [css, utilities]) {
    expect(sheet).not.toMatch(/display:\s*none|visibility:\s*hidden|opacity:\s*0[;\s]/)
  }
  // Every rule is scoped, so the Orca style renders exactly as upstream.
  const selectors = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('}')
    .map((block) => block.split('{')[0].trim())
    .filter(Boolean)
  for (const selector of selectors) {
    // Split on top-level commas only; :is(a, b) stays one selector.
    for (const part of selector.split(/,(?![^(]*\))/)) {
      expect(part).toContain("[data-sidebar-style='herdr']")
    }
  }
})
