import type { AgentListStatus } from '../../../../../shared/agent-status/presentation/agent-list-status'
import {
  parseExecutionHostId,
  type ExecutionHostKind
} from '../../../../../shared/execution-host/execution-host'

/** Herdr's four agent sections; every Orca list status lands in exactly one. */
export type HerdrAgentBucket = 'needs-you' | 'working' | 'done' | 'idle'

export const HERDR_AGENT_BUCKET_ORDER: readonly HerdrAgentBucket[] = [
  'needs-you',
  'working',
  'done',
  'idle'
]

export function herdrAgentBucket(status: AgentListStatus): HerdrAgentBucket {
  switch (status) {
    case 'waiting':
    case 'blocked':
    case 'permission':
    case 'failed':
      return 'needs-you'
    case 'working':
    case 'monitoring':
      return 'working'
    case 'done':
      return 'done'
    // Why: Orca never shows unproven or stopped turns as completion, so neither does Herdr.
    case 'idle':
    case 'interrupted':
    case 'unverifiable':
    case 'unconfirmed':
      return 'idle'
  }
}

export type HerdrAgentGroup<T> = { bucket: HerdrAgentBucket; items: T[] }

export function groupHerdrAgents<T>(
  items: readonly T[],
  read: (item: T) => { status: AgentListStatus; since: number }
): HerdrAgentGroup<T>[] {
  const byBucket = new Map<HerdrAgentBucket, { item: T; since: number }[]>()
  for (const item of items) {
    const { status, since } = read(item)
    const bucket = herdrAgentBucket(status)
    const list = byBucket.get(bucket) ?? []
    list.push({ item, since })
    byBucket.set(bucket, list)
  }
  return HERDR_AGENT_BUCKET_ORDER.flatMap((bucket) => {
    const list = byBucket.get(bucket)
    if (!list) {
      return []
    }
    list.sort((a, b) => b.since - a.since)
    return [{ bucket, items: list.map((entry) => entry.item) }]
  })
}

export type HerdrSpaceInput = {
  id: string
  repoId: string
  hostId: string
  isMainWorktree: boolean
}

export type HerdrProjectSpaces = { repoId: string; name: string; worktreeIds: string[] }

export type HerdrMachine = {
  hostId: string
  kind: ExecutionHostKind
  label: string
  worktreeCount: number
  projects: HerdrProjectSpaces[]
}

const MACHINE_KIND_RANK: Record<ExecutionHostKind, number> = { local: 0, ssh: 1, runtime: 2 }

/** Machine → project → worktrees (main first); input order is kept everywhere else. */
export function groupHerdrSpaces(args: {
  worktrees: readonly HerdrSpaceInput[]
  repoName: (repoId: string) => string
  machineLabel: (hostId: string) => string
}): HerdrMachine[] {
  const machines = new Map<string, HerdrMachine & { byRepo: Map<string, HerdrSpaceInput[]> }>()
  for (const worktree of args.worktrees) {
    let machine = machines.get(worktree.hostId)
    if (!machine) {
      machine = {
        hostId: worktree.hostId,
        kind: parseExecutionHostId(worktree.hostId)?.kind ?? 'local',
        label: args.machineLabel(worktree.hostId),
        worktreeCount: 0,
        projects: [],
        byRepo: new Map()
      }
      machines.set(worktree.hostId, machine)
    }
    machine.worktreeCount += 1
    const repoRows = machine.byRepo.get(worktree.repoId) ?? []
    repoRows.push(worktree)
    machine.byRepo.set(worktree.repoId, repoRows)
  }
  return [...machines.values()]
    .map(({ byRepo, ...machine }, index) => ({
      index,
      machine: {
        ...machine,
        projects: [...byRepo].map(([repoId, rows]) => ({
          repoId,
          name: args.repoName(repoId),
          worktreeIds: [
            ...rows.filter((row) => row.isMainWorktree),
            ...rows.filter((row) => !row.isMainWorktree)
          ].map((row) => row.id)
        }))
      }
    }))
    .sort(
      (a, b) =>
        MACHINE_KIND_RANK[a.machine.kind] - MACHINE_KIND_RANK[b.machine.kind] || a.index - b.index
    )
    .map(({ machine }) => machine)
}

export type HerdrStatusBarSummary = {
  machine: string
  branch: string | null
  agentCount: number
  needsYouCount: number
  workingCount: number
}

export function summarizeHerdrStatusBar(args: {
  machine: string
  branch: string | null
  groups: readonly HerdrAgentGroup<unknown>[]
}): HerdrStatusBarSummary {
  const count = (bucket: HerdrAgentBucket): number =>
    args.groups.find((group) => group.bucket === bucket)?.items.length ?? 0
  return {
    machine: args.machine,
    branch: args.branch,
    agentCount: args.groups.reduce((total, group) => total + group.items.length, 0),
    needsYouCount: count('needs-you'),
    workingCount: count('working')
  }
}

export function formatHerdrElapsed(sinceMs: number, nowMs: number): string {
  const seconds = Math.max(0, Math.floor((nowMs - sinceMs) / 1000))
  if (seconds < 60) {
    return `${seconds}s`
  }
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) {
    return `${minutes}m`
  }
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours}h`
  }
  return `${Math.floor(hours / 24)}d`
}
