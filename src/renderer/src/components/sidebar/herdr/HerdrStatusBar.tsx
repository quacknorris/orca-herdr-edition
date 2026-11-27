import type React from 'react'
import { useMemo } from 'react'
import { GitBranch, Monitor, Server } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'
import { activityThreadStatusId } from '@/components/activity/threads/activity-thread-presentation'
import { useAllAgentPaneThreads } from '@/components/activity/threads/use-agent-pane-threads'
import { branchDisplayName } from '../workspace-card/identity/worktree-branch-display'
import {
  getSettingsFocusedExecutionHostId,
  getWorktreeExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { groupHerdrAgents, summarizeHerdrStatusBar } from './herdr-sidebar-model'
import { useHerdrMachines } from './use-herdr-machines'

/** Herdr's bottom bar: machine · branch · N agents · N need you, for the active workspace. */
export function HerdrStatusBar(): React.JSX.Element {
  const t = useTranslate()
  const machines = useHerdrMachines()
  // Why a joined string: a primitive keeps this selector from re-rendering on unrelated store writes.
  const activeKey = useAppStore((s) => {
    const worktree = s.activeWorktreeId ? findWorktreeById(s, s.activeWorktreeId) : null
    if (!worktree) {
      return ''
    }
    const repo = s.repos.find((r) => r.id === worktree.repoId)
    const hostId = getWorktreeExecutionHostId(
      worktree,
      repo,
      getSettingsFocusedExecutionHostId(s.settings)
    )
    return `${hostId}\n${worktree.branch ? branchDisplayName(worktree.branch) : ''}`
  })
  const active = useMemo(() => {
    if (!activeKey) {
      return null
    }
    const [hostId, branch] = activeKey.split('\n')
    return { hostId, branch: branch || null }
  }, [activeKey])
  const { allThreads } = useAllAgentPaneThreads({ badgeOnly: true })
  const summary = useMemo(() => {
    const machine =
      machines.find((m) => m.hostId === (active?.hostId ?? 'local')) ??
      machines.find((m) => m.kind === 'local')
    return summarizeHerdrStatusBar({
      machine: machine?.label ?? t('herdr.machines.thisComputer', 'This computer'),
      branch: active?.branch ?? null,
      groups: groupHerdrAgents(allThreads, (thread) => ({
        status: activityThreadStatusId(thread),
        since: thread.latestTimestamp
      }))
    })
  }, [active, allThreads, machines, t])
  const MachineIcon = active && active.hostId !== 'local' ? Server : Monitor
  return (
    <div className="herdr-statusbar" data-herdr-statusbar="" role="status">
      <span className="herdr-statusbar-item">
        <MachineIcon className="size-3" aria-hidden="true" />
        <span className="truncate">{summary.machine}</span>
      </span>
      {summary.branch ? (
        <span className="herdr-statusbar-item">
          <GitBranch className="size-3" aria-hidden="true" />
          <span className="truncate">{summary.branch}</span>
        </span>
      ) : null}
      <span className="herdr-statusbar-item" data-herdr-statusbar-agents="">
        <span className="herdr-working-dot" aria-hidden="true" />
        {t('herdr.statusBar.agents', '{{count}} agents', { count: summary.agentCount })}
        {summary.needsYouCount > 0 ? (
          <span className="herdr-statusbar-needs">
            {t('herdr.statusBar.needsYou', '· {{count}} need you', {
              count: summary.needsYouCount
            })}
          </span>
        ) : null}
      </span>
    </div>
  )
}
