/** Herdr edition: Orca's release feed would replace this fork, so updates stay off. */
export const HERDR_EDITION_AUTO_UPDATE_DISABLED = true

export const HERDR_EDITION_PRODUCT_NAME = 'Orca · Herdr edition'

export function formatHerdrEditionVersion(version: string): string {
  return `${HERDR_EDITION_PRODUCT_NAME} ${version}`
}
