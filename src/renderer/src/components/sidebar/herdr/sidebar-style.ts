import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useAppStore } from '@/store'

export type SidebarStyle = NonNullable<GlobalSettings['leftSidebarStyle']>

/** Herdr is the fork's default; only an explicit 'orca' restores the upstream sidebar. */
export function resolveSidebarStyle(
  settings: Pick<GlobalSettings, 'leftSidebarStyle'> | null | undefined
): SidebarStyle {
  return settings?.leftSidebarStyle === 'orca' ? 'orca' : 'herdr'
}

export function useSidebarStyle(): SidebarStyle {
  return useAppStore((s) => resolveSidebarStyle(s.settings))
}
