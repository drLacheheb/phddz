import type { UxUiAuditOptions } from '../ux-ui-audit'
import { checkActions, checkBorders, checkTablists } from './containers'
import { createContext } from './context'
import { checkFontFloor, checkInputSize, checkLabels, checkProse } from './readability'
import {
  checkDocumentWidth,
  checkLandmarks,
  checkLinks,
  checkNavigation,
  checkSkipLink,
  checkTitleAndLanguage
} from './structure'

export function collect(config: Required<UxUiAuditOptions>) {
  const audit = createContext(config)
  checkTitleAndLanguage(audit)
  checkDocumentWidth(audit)
  checkLandmarks(audit)
  checkSkipLink(audit)
  checkNavigation(audit)
  checkLinks(audit)
  checkLabels(audit)
  checkFontFloor(audit)
  checkInputSize(audit)
  checkProse(audit)
  checkActions(audit)
  checkBorders(audit)
  checkTablists(audit)
  return audit.issues
}
