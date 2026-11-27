import type React from 'react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useTranslate } from '@/i18n/use-translate'
import {
  SettingsRow,
  SettingsSegmentedControl
} from '@/components/settings/form-controls/SettingsFormControls'
import { resolveSidebarStyle, type SidebarStyle } from './sidebar-style'

export function SidebarStyleSetting({
  settings,
  updateSettings
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = t('herdr.settings.sidebarStyle.label', 'Sidebar style')
  return (
    <SettingsRow
      label={label}
      description={t(
        'herdr.settings.sidebarStyle.description',
        'Herdr draws the left sidebar with compact spaces, an Agents section and a status bar. Orca restores the upstream look.'
      )}
      control={
        <SettingsSegmentedControl<SidebarStyle>
          size="sm"
          value={resolveSidebarStyle(settings)}
          onChange={(leftSidebarStyle) => updateSettings({ leftSidebarStyle })}
          ariaLabel={label}
          options={[
            { value: 'herdr', label: t('herdr.settings.sidebarStyle.herdr', 'Herdr') },
            { value: 'orca', label: t('herdr.settings.sidebarStyle.orca', 'Orca') }
          ]}
        />
      }
    />
  )
}
