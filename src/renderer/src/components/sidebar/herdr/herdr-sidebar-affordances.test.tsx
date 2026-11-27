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
import { getWorkspaceReferenceRequest } from '../workspace-card/review/workspace-reference-details'
import {
  FIXTURE_REPO,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from '../worktree-card-slot-fixture-seeds'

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
  opts: { isPinned?: boolean; mergedPr?: number } = {}
): HTMLElement {
  useAppStore.setState({ settings: getDefaultSettings('/home/test') })
  seedWorkspaces([seed], NOW)
  const pr = opts.mergedPr
  const worktree = {
    ...makeWorktree(seed, NOW),
    isPinned: opts.isPinned === true,
    linkedItems: pr
      ? [
          {
            provider: 'github' as const,
            type: 'pr' as const,
            number: pr,
            url: `https://github.com/example/sample/pull/${pr}`
          }
        ]
      : []
  }
  const hostedReviewCache = { ...useAppStore.getState().hostedReviewCache }
  for (const item of worktree.linkedItems) {
    hostedReviewCache[getWorkspaceReferenceRequest(item, worktree, REPO).key] = {
      fetchedAt: NOW,
      data: {
        provider: 'github',
        number: item.number,
        title: 'Merged change',
        url: item.url,
        state: 'merged',
        status: 'success',
        updatedAt: new Date(NOW).toISOString(),
        mergeable: 'MERGEABLE'
      }
    }
  }
  useAppStore.setState({
    repos: [REPO],
    hostedReviewCache,
    worktreeCardProperties: [...WORKTREE_CARD_PROPERTIES]
  })
  return render(
    <ConfirmationDialogContext.Provider value={declineConfirmation}>
      <TooltipProvider>
        <div data-sidebar-style="herdr">
          <WorktreeCard worktree={worktree} repo={REPO} nativeDragEnabled={false} />
        </div>
      </TooltipProvider>
    </ConfirmationDialogContext.Provider>
  ).container
}

function openCardMenu(container: HTMLElement): ReturnType<typeof within> {
  const title = container.querySelector('[data-worktree-title-inline-rename]')
  expect(title).not.toBeNull()
  fireEvent.contextMenu(title!)
  return within(screen.getByRole('menu'))
}

it('keeps the linked merged PR, the unread alert and the pin/sleep/delete menu on a Herdr row', () => {
  const container = renderHerdrCard(
    {
      id: 'wt-merged',
      name: 'merged-work',
      agents: [{ agentType: 'claude', state: 'done', minutesAgo: 3 }],
      manualUnread: true
    },
    { isPinned: true, mergedPr: 4821 }
  )
  expect(within(container).getByText('Show 1 linked review or task')).toBeTruthy()
  expect(container.querySelector('[data-worktree-unread-alert]')).not.toBeNull()
  const menu = openCardMenu(container)
  for (const name of [/^Sleep$/, /^Unpin$/, /^Mark Read$/, /^Delete/, /^Edit Details/]) {
    expect(menu.getByRole('menuitem', { name })).toBeTruthy()
  }
})

it('keeps the sleeping dim and offers Pin on an unpinned sleeping Herdr row', () => {
  const container = renderHerdrCard({ id: 'wt-asleep', name: 'asleep', agents: [] })
  expect(container.querySelector('[data-worktree-sleeping-dim]')).not.toBeNull()
  expect(openCardMenu(container).getByRole('menuitem', { name: /^Pin$/ })).toBeTruthy()
})

it('never hides upstream sidebar content from the Herdr stylesheet', () => {
  const css = readFileSync(join(__dirname, 'herdr-sidebar.css'), 'utf8')
  expect(css).not.toMatch(/display:\s*none|visibility:\s*hidden|opacity:\s*0[;\s]/)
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
