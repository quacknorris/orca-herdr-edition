import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { AgentWorkingSpinner } from '@/components/agent/status/AgentWorkingSpinner'
import type { HerdrAgentBucket } from './herdr-sidebar-model'

/** Herdr's trailing status: blue spinner, orange "Needs you" pill, green dot or hollow ring. */
export function HerdrStatusGlyph({ bucket }: { bucket: HerdrAgentBucket }): React.JSX.Element {
  const t = useTranslate()
  if (bucket === 'working') {
    return (
      <span className="herdr-status" data-herdr-status="working">
        <AgentWorkingSpinner className="size-3" />
      </span>
    )
  }
  if (bucket === 'needs-you') {
    return (
      <span className="herdr-needs-you" data-herdr-status="needs-you">
        {t('herdr.agents.needsYou', 'Needs you')}
      </span>
    )
  }
  return (
    <span className="herdr-status" data-herdr-status={bucket}>
      <span className={bucket === 'done' ? 'herdr-done-dot' : 'herdr-idle-ring'} />
    </span>
  )
}
