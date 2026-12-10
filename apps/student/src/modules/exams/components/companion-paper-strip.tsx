import type { ExamPaperDto } from 'contracts'
import { ArrowRight, FileText } from 'lucide-react'
import { buttonVariants, cn, Item, ItemActions, ItemContent, ItemDescription, ItemMedia } from 'ui'

import { useLocale } from '@/lib/i18n/locale'

interface CompanionPaperStripProps {
  companion: ExamPaperDto
}

export default function CompanionPaperStrip({ companion }: CompanionPaperStripProps) {
  const { messages } = useLocale()
  const roleLabel =
    companion.coeff === 1
      ? messages.preview.companionCommonCore
      : messages.preview.companionSpecialty
  const materialNames = companion.materials.map((material) => material.name).join(', ')
  const companionHref = `/exams/${encodeURIComponent(companion.id)}`

  return (
    <Item
      variant="muted"
      role="complementary"
      aria-label={messages.preview.companionLabel}
      className="border-border px-4 py-3 justify-between gap-3"
      render={<aside />}
    >
      <ItemMedia variant="icon" className="text-muted-foreground">
        <FileText aria-hidden="true" />
      </ItemMedia>

      <ItemContent className="min-w-0">
        <ItemDescription className="line-clamp-none">
          <span>{messages.preview.companionLabel}</span>{' '}
          <span className="font-medium text-foreground">
            {messages.archive.coeffLabel(companion.coeff)} ({roleLabel})
            {materialNames ? ` · ${materialNames}` : ''}
          </span>
        </ItemDescription>
      </ItemContent>

      <ItemActions className="shrink-0">
        <a
          href={companionHref}
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'shrink-0')}
        >
          <span>{messages.preview.openCompanion(companion.coeff)}</span>
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
        </a>
      </ItemActions>
    </Item>
  )
}
