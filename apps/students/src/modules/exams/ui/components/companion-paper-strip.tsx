import { Link } from '@tanstack/react-router'
import { type ExamPaperDto, getExamSlug } from 'contracts/client'
import { ArrowRight, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { buttonVariants, cn, Item, ItemActions, ItemContent, ItemDescription, ItemMedia } from 'ui'

interface CompanionPaperStripProps {
  companion: ExamPaperDto
}

export default function CompanionPaperStrip({ companion }: CompanionPaperStripProps) {
  const { t } = useTranslation()
  const roleLabel =
    companion.coeff === 1 ? t('preview.companionCommonCore') : t('preview.companionSpecialty')
  const materialNames = companion.materials.map((material) => material.name).join(', ')
  const companionSlug = getExamSlug(companion)

  return (
    <Item
      variant="muted"
      role="complementary"
      aria-label={t('preview.companionLabel')}
      className="border-border px-4 py-3 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3"
      render={<aside />}
    >
      <ItemMedia variant="icon" className="text-muted-foreground">
        <FileText aria-hidden="true" />
      </ItemMedia>

      <ItemContent className="min-w-0">
        <ItemDescription className="line-clamp-none">
          <span>{t('preview.companionLabel')}</span>{' '}
          <span className="font-medium text-foreground tabular-nums">
            {t('archive.coeffLabel', { coeff: companion.coeff })} ({roleLabel})
            {materialNames ? ` · ${materialNames}` : ''}
          </span>
        </ItemDescription>
      </ItemContent>

      <ItemActions className="shrink-0">
        <Link
          to="/exams/$slug"
          params={{ slug: companionSlug }}
          preload="intent"
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'shrink-0')}
        >
          <span className="tabular-nums">
            {t('preview.openCompanion', { coeff: companion.coeff })}
          </span>
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </ItemActions>
    </Item>
  )
}
