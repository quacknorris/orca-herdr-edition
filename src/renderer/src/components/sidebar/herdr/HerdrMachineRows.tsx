import type React from 'react'
import { Check, Monitor, Server } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBoundedHostRows } from '@/components/host-picker/use-bounded-host-rows'
import { HostListSearchField } from '@/components/host-picker/HostListSearchField'
import { HostListOverflowNote } from '@/components/host-picker/HostListOverflowNote'
import type { ExecutionHostHealth } from '../../../../../shared/execution-host/execution-host-health'
import { useHerdrMachines, type HerdrMachineRow } from './use-herdr-machines'

const ONLINE: ReadonlySet<ExecutionHostHealth> = new Set(['local', 'available'])

/** Herdr machine rows; clicking one scopes Orca's list to that host, clicking again shows all. */
export function HerdrMachineRows(): React.JSX.Element | null {
  const machines = useHerdrMachines()
  const scope = useAppStore((s) => s.workspaceHostScope)
  const setScope = useAppStore((s) => s.setWorkspaceHostScope)
  const rows = useBoundedHostRows(machines)
  if (machines.length === 0) {
    return null
  }
  return (
    <div className="herdr-machines" data-herdr-machines="">
      {rows.searchable ? <HostListSearchField value={rows.query} onChange={rows.setQuery} /> : null}
      {rows.shown.map((row) => (
        <HerdrMachine
          key={row.id}
          machine={row}
          scoped={scope === row.id}
          onToggle={() => setScope(scope === row.id ? 'all' : row.id)}
        />
      ))}
      <HostListOverflowNote hiddenCount={rows.hiddenCount} />
    </div>
  )
}

function HerdrMachine({
  machine,
  scoped,
  onToggle
}: {
  machine: HerdrMachineRow
  scoped: boolean
  onToggle: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const health = machine.option?.health ?? (machine.kind === 'local' ? 'local' : 'disconnected')
  const online = ONLINE.has(health)
  const Icon = machine.kind === 'local' ? Monitor : Server
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="herdr-machine"
          data-herdr-machine={machine.hostId}
          data-herdr-machine-kind={machine.kind}
          aria-pressed={scoped}
          onClick={onToggle}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="herdr-machine-name">{machine.label}</span>
          <span className="herdr-count">{machine.worktreeCount}</span>
          {scoped ? <Check className="size-3 shrink-0" aria-hidden="true" /> : null}
          <span
            className={online ? 'herdr-done-dot' : 'herdr-idle-ring'}
            role="img"
            aria-label={
              online
                ? t('herdr.machines.online', 'Online')
                : t('herdr.machines.offline', 'Not connected')
            }
          />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={6}>
        <div className="flex flex-col gap-0.5">
          <span>
            {scoped
              ? t('herdr.machines.showAll', 'Show workspaces on every machine')
              : t('herdr.machines.scope', 'Show only workspaces on {{machine}}', {
                  machine: machine.label
                })}
          </span>
          {machine.projects.map((project) => (
            <span key={project.repoId} className="text-muted-foreground">
              {project.name} · {project.worktreeIds.length}
            </span>
          ))}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
