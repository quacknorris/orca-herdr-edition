import React, { useMemo, useState } from 'react'
import { ChevronDown, Layers } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import type { Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { activityThreadStatusId } from '@/components/activity/threads/activity-thread-presentation'
import { useAllAgentPaneThreads } from '@/components/activity/threads/use-agent-pane-threads'
import { collectHiddenChildAgentPaneKeys } from '@/components/activity/threads/activity-thread-child-agent'
import { useNow } from '@/lib/window-activity/use-now'
import type { AgentPaneThread } from '@/components/activity/threads/activity-thread-types'
import { hasActivityThreadWorkspace } from '@/components/activity/thread-list/activity-thread-actions'
import { useActivityThreadActionBindings } from '@/components/activity/thread-list/use-activity-thread-action-bindings'
import { ActivityThreadContextMenu } from '@/components/activity/thread-list/activity-thread-context-menu'
import { getFocusedAgentPaneKeyForWorktree } from '@/components/sidebar/workspace-card/activity/focused-agent-row-highlight'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  formatHerdrElapsed,
  groupHerdrAgents,
  type HerdrAgentBucket,
  type HerdrAgentGroup
} from './herdr-sidebar-model'
import { HerdrStatusGlyph } from './HerdrStatusGlyph'

const ELAPSED_TICK_MS = 30_000

export function threadSince(thread: AgentPaneThread): number {
  return (
    thread.currentAgentEntry?.stateStartedAt ??
    thread.paneEntry?.stateStartedAt ??
    thread.latestTimestamp
  )
}

export function herdrBucketLabel(bucket: HerdrAgentBucket, t: Translate): string {
  switch (bucket) {
    case 'needs-you':
      return t('herdr.agents.needsYou', 'Needs you')
    case 'working':
      return t('herdr.agents.working', 'Working')
    case 'done':
      return t('herdr.agents.done', 'Done')
    case 'idle':
      return t('herdr.agents.idle', 'Idle')
  }
}

/** Herdr's Agents section: Orca's agent threads grouped by status, with Orca's row actions. */
export function HerdrAgentsSection(): React.JSX.Element {
  const t = useTranslate()
  const showChildAgents = useAppStore((s) => s.agentsShowChildAgents)
  const setSidebarBody = useAppStore((s) => s.setSidebarBody)
  const selectedPaneKey = useAppStore((s) =>
    s.activeWorktreeId ? getFocusedAgentPaneKeyForWorktree(s, s.activeWorktreeId) : null
  )
  // Why all threads: each agent routes by its own workspace owner, not by the Activity view's host scope.
  const { storeData, allThreads } = useAllAgentPaneThreads()
  const visibleThreads = useMemo(() => {
    if (showChildAgents) {
      return allThreads
    }
    const hidden = collectHiddenChildAgentPaneKeys(allThreads)
    return allThreads.filter(
      (thread) => !hidden.has(thread.paneKey) || thread.paneKey === selectedPaneKey
    )
  }, [allThreads, showChildAgents, selectedPaneKey])
  const actions = useActivityThreadActionBindings({
    visibleThreads,
    markAllReadThreads: visibleThreads,
    acknowledgeAgents: storeData.acknowledgeAgents,
    unacknowledgeAgents: storeData.unacknowledgeAgents
  })
  const groups = useMemo(
    () =>
      groupHerdrAgents(visibleThreads, (thread) => ({
        status: activityThreadStatusId(thread),
        since: threadSince(thread)
      })),
    [visibleThreads]
  )
  const [collapsed, setCollapsed] = useState(false)
  const now = useNow(ELAPSED_TICK_MS, groups.length > 0)
  const label = t('herdr.agents.title', 'Agents')
  return (
    <section data-herdr-agents="" aria-label={label} className="herdr-agents">
      <div className="herdr-agents-head">
        <button
          type="button"
          className="herdr-agents-title"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        >
          <span>{label}</span>
          <span className="herdr-count">{visibleThreads.length}</span>
          <ChevronDown className={cn('size-3', collapsed && '-rotate-90')} aria-hidden="true" />
        </button>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="herdr-icon-button"
              aria-label={t('herdr.agents.openActivity', 'Open the full agents view')}
              onClick={() => setSidebarBody?.('agents')}
            >
              <Layers className="size-3.5" aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {t('herdr.agents.openActivity', 'Open the full agents view')}
          </TooltipContent>
        </Tooltip>
      </div>
      {collapsed ? null : (
        <div className="herdr-agents-list scrollbar-sleek" role="list">
          {groups.length === 0 ? (
            <div className="herdr-empty">{t('herdr.agents.empty', 'No agents running')}</div>
          ) : (
            groups.map((group) => (
              <HerdrAgentGroupRows
                key={group.bucket}
                group={group}
                now={now}
                selectedPaneKey={selectedPaneKey}
                canJump={hasActivityThreadWorkspace}
                actions={actions}
              />
            ))
          )}
        </div>
      )}
    </section>
  )
}

type Actions = ReturnType<typeof useActivityThreadActionBindings>

function HerdrAgentGroupRows({
  group,
  now,
  selectedPaneKey,
  canJump,
  actions
}: {
  group: HerdrAgentGroup<AgentPaneThread>
  now: number
  selectedPaneKey: string | null
  canJump: (thread: AgentPaneThread) => boolean
  actions: Actions
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div role="group" aria-label={herdrBucketLabel(group.bucket, t)}>
      <div className="herdr-agent-group" data-herdr-bucket={group.bucket}>
        {herdrBucketLabel(group.bucket, t)}
      </div>
      {group.items.map((thread) => (
        <ActivityThreadContextMenu
          key={thread.paneKey}
          thread={thread}
          canJump={canJump(thread)}
          canMarkUnread={() => true}
          onOpen={actions.selectThread}
          onJump={actions.jumpToWorkspace}
          onMarkRead={actions.markThreadRead}
          onMarkUnread={actions.markThreadUnread}
          onMarkManyRead={actions.markThreadsRead}
          onMarkManyUnread={actions.markThreadsUnread}
        >
          {() => (
            <button
              type="button"
              role="listitem"
              className="herdr-agent-row"
              data-herdr-agent-row={thread.paneKey}
              data-herdr-bucket={group.bucket}
              data-selected={thread.paneKey === selectedPaneKey || undefined}
              data-unread={thread.unread || undefined}
              onClick={() => actions.selectThread(thread)}
            >
              <AgentTypeIcon agentType={thread.agentType} size={14} />
              <span className="herdr-agent-name">{thread.paneTitle}</span>
              <span className="herdr-agent-space">{thread.worktree.displayName}</span>
              {thread.unread ? <span className="herdr-unread-dot" aria-hidden="true" /> : null}
              <span className="herdr-elapsed">{formatHerdrElapsed(threadSince(thread), now)}</span>
              <HerdrStatusGlyph bucket={group.bucket} />
            </button>
          )}
        </ActivityThreadContextMenu>
      ))}
    </div>
  )
}
