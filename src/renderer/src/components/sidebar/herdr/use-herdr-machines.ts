import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { useAppStoreWithHostStatuses } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { getHostDisplayLabelOverrides } from '../../../../../shared/execution-host/host-setting-overrides'
import {
  getSettingsFocusedExecutionHostId,
  getWorktreeExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { translateHostDisplayLabel } from '@/runtime/hosts/display/execution-host-label'
import { useTranslate } from '@/i18n/use-translate'
import { createSidebarHostOptionsSelector } from '../worktree-list/listing/use-section-rows'
import type { SidebarHostOption } from '../worktree-list/controls/sidebar-host-options'
import { groupHerdrSpaces, type HerdrMachine, type HerdrSpaceInput } from './herdr-sidebar-model'

export type HerdrMachineRow = HerdrMachine & { option: SidebarHostOption | null }

/** Machines from Orca's own host registry, with their non-archived workspaces grouped by project. */
export function useHerdrMachines(): HerdrMachineRow[] {
  const t = useTranslate()
  const settings = useAppStore((s) => s.settings)
  const repos = useAppStore((s) => s.repos)
  const worktreesByRepo = useAppStore(selectWorktreesByRepo)
  const selectHostOptions = useMemo(() => createSidebarHostOptionsSelector(), [])
  const hostLabelOverrides = useMemo(() => getHostDisplayLabelOverrides(settings), [settings])
  const hostOptions = useAppStoreWithHostStatuses((state, statuses) =>
    selectHostOptions(state, statuses, repos, settings, hostLabelOverrides)
  )
  return useMemo(() => {
    const defaultHostId = getSettingsFocusedExecutionHostId(settings)
    const repoById = new Map(repos.map((repo) => [repo.id, repo]))
    const optionById = new Map(hostOptions.map((option) => [option.id as string, option]))
    const worktrees: HerdrSpaceInput[] = []
    for (const [repoId, list] of Object.entries(worktreesByRepo ?? {})) {
      for (const worktree of list ?? []) {
        if (worktree.isArchived) {
          continue
        }
        worktrees.push({
          id: worktree.id,
          repoId,
          hostId: getWorktreeExecutionHostId(worktree, repoById.get(repoId), defaultHostId),
          isMainWorktree: worktree.isMainWorktree
        })
      }
    }
    const machineLabel = (hostId: string): string => {
      const option = optionById.get(hostId)
      return option ? translateHostDisplayLabel(option, t) : hostId
    }
    const machines = groupHerdrSpaces({
      worktrees,
      repoName: (repoId) => repoById.get(repoId)?.displayName ?? repoId,
      machineLabel
    })
    const listed = new Set(machines.map((machine) => machine.hostId))
    // Herdr always lists this computer, even before it has a workspace.
    const local = hostOptions.find((option) => option.kind === 'local')
    const rows: HerdrMachineRow[] = machines.map((machine) => ({
      ...machine,
      option: optionById.get(machine.hostId) ?? null
    }))
    if (local && !listed.has(local.id)) {
      rows.unshift({
        hostId: local.id,
        kind: 'local',
        label: machineLabel(local.id),
        worktreeCount: 0,
        projects: [],
        option: local
      })
    }
    return rows
  }, [hostOptions, repos, settings, t, worktreesByRepo])
}
