import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { useAppStoreWithHostStatuses } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { selectEphemeralVmHostLifecycles } from '@/store/slices/ephemeral-vm/ephemeral-vm-lifecycle'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { getHostDisplayLabelOverrides } from '../../../../../shared/execution-host/host-setting-overrides'
import {
  getWorktreeExecutionHostId,
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { buildExecutionHostRegistry } from '../../../../../shared/execution-host/execution-host-registry'
import type { ExecutionHostRegistryEntry } from '../../../../../shared/execution-host/execution-host-registry-entry'
import { indexExecutionHostsById } from '../../../../../shared/execution-host/managed-orcad-execution-host'
import { translateHostDisplayLabel } from '@/runtime/hosts/display/execution-host-label'
import { useTranslate } from '@/i18n/use-translate'
import { groupHerdrSpaces, type HerdrMachine, type HerdrSpaceInput } from './herdr-sidebar-model'

export type HerdrMachineRow = HerdrMachine & {
  /** The owner id Orca's host scope filters by. */
  id: ExecutionHostId
  option: ExecutionHostRegistryEntry | null
}

function useHerdrHostRegistry(): ExecutionHostRegistryEntry[] {
  const settings = useAppStore((s) => s.settings)
  const repos = useAppStore((s) => s.repos)
  const sshTargetLabels = useAppStore((s) => s.sshTargetLabels)
  const sshConnectionStates = useAppStore((s) => s.sshConnectionStates)
  const runtimeEnvironments = useAppStore((s) => s.runtimeEnvironments)
  const ephemeralVmHosts = useAppStore(selectEphemeralVmHostLifecycles)
  const statuses = useAppStoreWithHostStatuses((_state, hostStatuses) => hostStatuses)
  return useMemo(
    () =>
      buildExecutionHostRegistry({
        repos,
        settings,
        sshTargetLabels,
        sshConnectionStates,
        runtimeEnvironments,
        runtimeStatusByEnvironmentId: statuses,
        hostLabelOverrides: getHostDisplayLabelOverrides(settings),
        ephemeralVmHosts
      }),
    [
      repos,
      settings,
      sshTargetLabels,
      sshConnectionStates,
      runtimeEnvironments,
      statuses,
      ephemeralVmHosts
    ]
  )
}

/** Machines from Orca's host registry, each workspace placed on its owner, grouped by project. */
export function useHerdrMachines(): HerdrMachineRow[] {
  const t = useTranslate()
  const repos = useAppStore((s) => s.repos)
  const worktreesByRepo = useAppStore(selectWorktreesByRepo)
  const hosts = useHerdrHostRegistry()
  return useMemo(() => {
    const repoById = new Map(repos.map((repo) => [repo.id, repo]))
    const hostById: ReadonlyMap<string, ExecutionHostRegistryEntry> = indexExecutionHostsById(hosts)
    const scopeIds = new Map<string, ExecutionHostId>([
      [LOCAL_EXECUTION_HOST_ID, LOCAL_EXECUTION_HOST_ID]
    ])
    const worktrees: HerdrSpaceInput[] = []
    for (const [repoId, list] of Object.entries(worktreesByRepo ?? {})) {
      for (const worktree of list ?? []) {
        if (worktree.isArchived) {
          continue
        }
        const ownerId = getWorktreeExecutionHostId(worktree, repoById.get(repoId))
        // A managed server merged into its SSH host is shown as that one machine.
        const hostId = hostById.get(ownerId)?.id ?? ownerId
        scopeIds.set(hostId, hostId)
        worktrees.push({ id: worktree.id, repoId, hostId, isMainWorktree: worktree.isMainWorktree })
      }
    }
    const machineLabel = (hostId: string): string => {
      const host = hostById.get(hostId)
      return host ? translateHostDisplayLabel(host, t) : hostId
    }
    const machines = groupHerdrSpaces({
      worktrees,
      repoName: (repoId) => repoById.get(repoId)?.displayName ?? repoId,
      machineLabel
    })
    const rows: HerdrMachineRow[] = machines.map((machine) => ({
      ...machine,
      id: scopeIds.get(machine.hostId) ?? LOCAL_EXECUTION_HOST_ID,
      option: hostById.get(machine.hostId) ?? null
    }))
    // Herdr always lists this computer, even before it has a workspace.
    if (!rows.some((row) => row.kind === 'local')) {
      rows.unshift({
        hostId: LOCAL_EXECUTION_HOST_ID,
        id: LOCAL_EXECUTION_HOST_ID,
        kind: 'local',
        label: machineLabel(LOCAL_EXECUTION_HOST_ID),
        worktreeCount: 0,
        projects: [],
        option: hostById.get(LOCAL_EXECUTION_HOST_ID) ?? null
      })
    }
    return rows
  }, [hosts, repos, t, worktreesByRepo])
}
