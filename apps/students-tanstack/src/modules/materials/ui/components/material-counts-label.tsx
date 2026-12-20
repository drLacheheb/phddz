import type { PublicMaterialSummaryDto } from 'contracts/client'
import { useTranslation } from 'react-i18next'

export function MaterialCountsLabel({ material }: { material: PublicMaterialSummaryDto }) {
  const { t } = useTranslation()
  return (
    <>
      {t('materials.examCount', { count: material.examCount })} ·{' '}
      {t('materials.packCount', { count: material.coursePackCount })}
    </>
  )
}
