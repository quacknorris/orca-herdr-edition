import { describe, expect, it } from 'vitest'
import {
  formatHerdrElapsed,
  groupHerdrAgents,
  groupHerdrSpaces,
  herdrAgentBucket,
  summarizeHerdrStatusBar
} from './herdr-sidebar-model'

describe('groupHerdrSpaces', () => {
  const repoName = (id: string): string => ({ r1: 'orca', r2: 'herdr' })[id] ?? id
  const machineLabel = (id: string): string =>
    id === 'local' ? 'This computer' : id.replace(/^\w+:/, '')

  it('groups machine → project → worktrees with local first and main worktrees first', () => {
    const machines = groupHerdrSpaces({
      worktrees: [
        { id: 'ssh-feat', repoId: 'r1', hostId: 'ssh:box', isMainWorktree: false },
        { id: 'feat-a', repoId: 'r1', hostId: 'local', isMainWorktree: false },
        { id: 'rt-main', repoId: 'r2', hostId: 'runtime:paired', isMainWorktree: true },
        { id: 'main', repoId: 'r1', hostId: 'local', isMainWorktree: true },
        { id: 'h-feat', repoId: 'r2', hostId: 'local', isMainWorktree: false },
        { id: 'feat-b', repoId: 'r1', hostId: 'local', isMainWorktree: false }
      ],
      repoName,
      machineLabel
    })

    expect(
      machines.map((m) => ({
        hostId: m.hostId,
        kind: m.kind,
        label: m.label,
        count: m.worktreeCount,
        projects: m.projects.map((p) => [p.name, ...p.worktreeIds])
      }))
    ).toEqual([
      {
        hostId: 'local',
        kind: 'local',
        label: 'This computer',
        count: 4,
        projects: [
          ['orca', 'main', 'feat-a', 'feat-b'],
          ['herdr', 'h-feat']
        ]
      },
      {
        hostId: 'ssh:box',
        kind: 'ssh',
        label: 'box',
        count: 1,
        projects: [['orca', 'ssh-feat']]
      },
      {
        hostId: 'runtime:paired',
        kind: 'runtime',
        label: 'paired',
        count: 1,
        projects: [['herdr', 'rt-main']]
      }
    ])
  })

  it('returns no machines for an empty catalog', () => {
    expect(groupHerdrSpaces({ worktrees: [], repoName, machineLabel })).toEqual([])
  })
})

describe('herdr agent buckets', () => {
  it('maps every attention state to needs-you and live work to working', () => {
    expect((['waiting', 'blocked', 'permission', 'failed'] as const).map(herdrAgentBucket)).toEqual(
      ['needs-you', 'needs-you', 'needs-you', 'needs-you']
    )
    expect((['working', 'monitoring'] as const).map(herdrAgentBucket)).toEqual([
      'working',
      'working'
    ])
    expect(herdrAgentBucket('done')).toBe('done')
    // Unproven outcomes must never read as completion.
    expect(
      (['idle', 'interrupted', 'unverifiable', 'unconfirmed'] as const).map(herdrAgentBucket)
    ).toEqual(['idle', 'idle', 'idle', 'idle'])
  })

  it('orders groups Needs you → Working → Done → Idle, newest first, and omits empty groups', () => {
    const agents = [
      { id: 'a', status: 'done', since: 10 },
      { id: 'b', status: 'working', since: 5 },
      { id: 'c', status: 'waiting', since: 1 },
      { id: 'd', status: 'working', since: 9 },
      { id: 'e', status: 'blocked', since: 7 }
    ] as const
    const groups = groupHerdrAgents(agents, (agent) => agent)
    expect(groups.map((g) => [g.bucket, ...g.items.map((i) => i.id)])).toEqual([
      ['needs-you', 'e', 'c'],
      ['working', 'd', 'b'],
      ['done', 'a']
    ])
  })
})

describe('summarizeHerdrStatusBar', () => {
  it('counts agents and those needing attention', () => {
    const groups = groupHerdrAgents(
      [
        { status: 'waiting', since: 1 },
        { status: 'failed', since: 2 },
        { status: 'working', since: 3 },
        { status: 'idle', since: 4 }
      ] as const,
      (agent) => agent
    )
    expect(summarizeHerdrStatusBar({ machine: 'This computer', branch: 'main', groups })).toEqual({
      machine: 'This computer',
      branch: 'main',
      agentCount: 4,
      needsYouCount: 2,
      workingCount: 1
    })
  })

  it('keeps an absent branch null', () => {
    expect(summarizeHerdrStatusBar({ machine: 'box', branch: null, groups: [] })).toEqual({
      machine: 'box',
      branch: null,
      agentCount: 0,
      needsYouCount: 0,
      workingCount: 0
    })
  })
})

describe('formatHerdrElapsed', () => {
  it('uses the largest whole unit', () => {
    const now = 1_000_000_000
    expect(formatHerdrElapsed(now - 12_000, now)).toBe('12s')
    expect(formatHerdrElapsed(now - 4 * 60_000, now)).toBe('4m')
    expect(formatHerdrElapsed(now - 3 * 3_600_000, now)).toBe('3h')
    expect(formatHerdrElapsed(now - 2 * 86_400_000, now)).toBe('2d')
    expect(formatHerdrElapsed(now + 5_000, now)).toBe('0s')
  })
})
