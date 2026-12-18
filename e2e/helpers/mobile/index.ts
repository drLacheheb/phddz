import type { MobileLayoutAuditOptions } from '../mobile-layout'
import { createContext } from './context'
import { checkTargets } from './controls'
import { checkArchive, checkDrawers, checkHeader, checkLists, checkOverlap } from './layout'
import {
  checkClipping,
  checkDocumentWidth,
  checkHeading,
  checkInputs,
  checkTypography,
  checkViewportBleed
} from './typography'

export function collect(config: Required<MobileLayoutAuditOptions>) {
  const audit = createContext(config)
  checkDocumentWidth(audit)
  checkViewportBleed(audit)
  checkClipping(audit)
  checkTypography(audit)
  checkHeading(audit)
  checkInputs(audit)
  checkTargets(audit)
  checkOverlap(audit)
  checkHeader(audit)
  checkLists(audit)
  checkDrawers(audit)
  checkArchive(audit)
  return audit.issues
}
