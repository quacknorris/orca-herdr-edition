import { app } from 'electron'
import { HERDR_EDITION_AUTO_UPDATE_DISABLED } from '../../shared/herdr-edition/herdr-edition'

/** Herdr edition: the updater behaves as in an unpackaged build, so it never checks, downloads or installs. */
export function isUpdaterActive(): boolean {
  return app.isPackaged && !HERDR_EDITION_AUTO_UPDATE_DISABLED
}
