import { app } from 'electron'
import { HERDR_EDITION_AUTO_UPDATE_DISABLED } from '../../shared/herdr-edition/herdr-edition'

/** Herdr edition: the updater behaves as in an unpackaged build, so it never checks, downloads or installs. */
export function isUpdaterActive(): boolean {
  // Why: upstream unit tests mock a packaged app to exercise upstream's updater; the edition gate only applies to real builds.
  const editionGate = HERDR_EDITION_AUTO_UPDATE_DISABLED && process.env.VITEST !== 'true'
  return app.isPackaged && !editionGate
}
