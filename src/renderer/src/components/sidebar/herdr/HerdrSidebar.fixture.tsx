import React from 'react'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import type { Worktree } from '../../../../../shared/worktree/types'
import { composeWorktreeHostIdentity } from '../../../../../shared/worktree/host-qualified-identity'
import { RepoMark } from '@/components/repo/RepoMark'
import WorktreeCard from '../workspace-card/surface/WorktreeCard'
import { getWorkspaceReferenceRequest } from '../workspace-card/review/workspace-reference-details'
import * as rows from '../worktree-list/rows/indentation'
import {
  FIXTURE_REPO,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from '../worktree-card-slot-fixture-seeds'
import { HerdrMachineRows } from './HerdrMachineRows'
import { HerdrAgentsSection } from './HerdrAgentsSection'
import { HerdrStatusBar } from './HerdrStatusBar'
import './herdr-sidebar.css'

const WIDTH = 300
const INDENT = 20

const SEEDS: WorkspaceSeed[] = [
  {
    id: 'wt-main',
    name: 'main',
    agents: [{ agentType: 'claude', state: 'working', minutesAgo: 3, toolName: 'Edit' }]
  },
  {
    id: 'wt-needs',
    name: 'fix-login-redirect',
    agents: [
      { agentType: 'codex', state: 'blocked', minutesAgo: 2, prompt: 'Approve the migration' }
    ]
  },
  {
    id: 'wt-merged',
    name: 'sidebar-herdr-look',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 18, message: 'Opened the PR' }]
  },
  {
    id: 'wt-parent',
    name: 'onboarding-v2',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 40, unread: true }]
  },
  {
    id: 'wt-child',
    name: 'onboarding-copy',
    agents: [{ agentType: 'codex', state: 'working', minutesAgo: 1, toolName: 'Read' }]
  },
  { id: 'wt-sleeping', name: 'bump-electron', agents: [], lastActivityMinutesAgo: 2900 }
]

const REPO = {
  ...FIXTURE_REPO,
  gitRemoteIdentity: {
    canonicalKey: 'github.com/example/sample',
    remoteName: 'origin',
    remoteUrl: 'https://github.com/example/sample.git'
  }
}
const MERGED_PR = {
  provider: 'github' as const,
  type: 'pr' as const,
  number: 4821,
  url: 'https://github.com/example/sample/pull/4821'
}
const PINNED = new Set(['wt-main'])
const now = Date.now()
const worktrees = new Map<string, Worktree>(
  SEEDS.map((seed) => {
    const worktree = makeWorktree(seed, now)
    return [
      seed.id,
      {
        ...worktree,
        isPinned: PINNED.has(seed.id),
        isMainWorktree: seed.id === 'wt-main',
        ...(seed.id === 'wt-main' ? { branch: 'main' } : {}),
        ...(seed.id === 'wt-merged' ? { linkedItems: [MERGED_PR] } : {})
      }
    ]
  })
)

function setup(): void {
  seedWorkspaces(SEEDS, now)
  const merged = worktrees.get('wt-merged')!
  useAppStore.setState((state) => ({
    repos: [REPO],
    worktreesByRepo: { ...state.worktreesByRepo, [FIXTURE_REPO.id]: [...worktrees.values()] },
    activeWorktreeId: 'wt-main',
    hostedReviewCache: {
      ...state.hostedReviewCache,
      [getWorkspaceReferenceRequest(MERGED_PR, merged, REPO).key]: {
        fetchedAt: now,
        data: {
          provider: 'github',
          number: MERGED_PR.number,
          title: 'Herdr look for the sidebar',
          url: MERGED_PR.url,
          state: 'merged',
          status: 'success',
          updatedAt: new Date(now).toISOString(),
          mergeable: 'MERGEABLE'
        }
      }
    }
  }))
}

function GroupLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="group/sidebar-header flex items-center">
      <span data-sidebar-section-title="">{children}</span>
    </div>
  )
}

// Stand-in for Orca's project header (it needs the list's DnD context); same hooks the CSS targets.
function ProjectHeader(): React.JSX.Element {
  return (
    <div
      role="button"
      data-repo-header-id={FIXTURE_REPO.id}
      className="mx-1 flex items-center px-2 text-worktree-sidebar-foreground"
    >
      <div className="flex size-4 shrink-0 items-center justify-center rounded-[4px]">
        <RepoMark repo={REPO} size="md" />
      </div>
      <span className="truncate text-[13px] font-semibold">{FIXTURE_REPO.displayName}</span>
    </div>
  )
}

function Card({
  id,
  nested,
  children
}: {
  id: string
  nested?: boolean
  children?: React.ReactNode
}): React.JSX.Element {
  const worktree = worktrees.get(id)!
  const childIds = children ? ['wt-child'] : undefined
  return (
    <div className="relative" data-worktree-id={id}>
      <WorktreeCard
        worktree={worktree}
        repo={REPO}
        isActive={id === 'wt-main'}
        contentIndent={nested ? 0 : INDENT}
        flushSurface
        nativeDragEnabled={false}
        lineageChildCount={childIds?.length ?? 0}
        lineageCollapsed={false}
        lineageDescendantIdentities={childIds?.map((child) =>
          composeWorktreeHostIdentity(undefined, child)
        )}
        lineageChildWorktreeIds={childIds}
        lineageChildren={children}
        lineageChildrenStyle={rows.getLineageChildrenInlineStyle(
          rows.LINEAGE_CHILDREN_INLINE_OFFSET
        )}
        onLineageToggle={childIds ? () => {} : undefined}
      />
    </div>
  )
}

function Sidebar({ herdr }: { herdr: boolean }): React.JSX.Element {
  return (
    <div
      data-sidebar-style={herdr ? 'herdr' : undefined}
      className="flex flex-col bg-worktree-sidebar text-worktree-sidebar-foreground"
    >
      <GroupLabel>Spaces</GroupLabel>
      {herdr ? <HerdrMachineRows /> : null}
      <GroupLabel>Pinned</GroupLabel>
      <Card id="wt-main" />
      <ProjectHeader />
      <Card id="wt-needs" />
      <Card id="wt-merged" />
      <Card id="wt-parent">
        <Card id="wt-child" nested />
      </Card>
      <Card id="wt-sleeping" />
      {herdr ? (
        <>
          <HerdrAgentsSection />
          <HerdrStatusBar />
        </>
      ) : null}
    </div>
  )
}

export const herdr = defineFixture({ width: WIDTH, setup, render: () => <Sidebar herdr /> })

export const orca = defineFixture({ width: WIDTH, setup, render: () => <Sidebar herdr={false} /> })
