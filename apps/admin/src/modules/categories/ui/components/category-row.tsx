import type { CategoryItemDto } from 'contracts'
import { Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  cn,
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

interface CategoryRowProps {
  item: CategoryItemDto
  isSelected: boolean
  onEdit: (item: CategoryItemDto) => void
  onRequestDelete: (item: CategoryItemDto) => void
}

export default function CategoryRow({
  item,
  isSelected,
  onEdit,
  onRequestDelete
}: CategoryRowProps) {
  const { t } = useTranslation()
  const isLinked = item.linkedPapersCount > 0
  const linkedLabel = t('categories.linkedPaper', { count: item.linkedPapersCount })

  return (
    <Item
      size="sm"
      className={cn(
        'rounded-none flex-col flex-nowrap items-stretch sm:flex-row sm:items-center min-w-0 gap-3 px-4 py-3 hover:bg-muted/30',
        isSelected && 'bg-muted/40'
      )}
    >
      <ItemContent className="w-full min-w-0 flex-1 gap-1.5">
        <ItemTitle dir="auto">{item.name}</ItemTitle>
        {item.aliases.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {item.aliases.map((alias) => (
              <Badge
                key={alias}
                variant="secondary"
                dir="auto"
                className="font-normal text-muted-foreground"
              >
                {alias}
              </Badge>
            ))}
          </div>
        )}
      </ItemContent>

      <ItemActions className="w-full sm:w-auto justify-between sm:justify-end shrink-0">
        <Badge variant="outline" className="tabular-nums">
          {linkedLabel}
        </Badge>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t('categories.editAria', { name: item.name })}
            onClick={() => {
              onEdit(item)
            }}
          >
            <Pencil aria-hidden="true" />
            <span>{t('categories.edit')}</span>
          </Button>

          <Tooltip>
            <TooltipTrigger
              render={
                <span className="inline-flex" tabIndex={isLinked ? 0 : undefined}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isLinked}
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    aria-label={
                      isLinked
                        ? `${t('categories.deleteAria', { name: item.name })}: ${t('categories.cannotDeleteLinked')}`
                        : t('categories.deleteAria', { name: item.name })
                    }
                    onClick={() => {
                      onRequestDelete(item)
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </span>
              }
            />
            <TooltipContent>
              {isLinked
                ? t('categories.cannotDeleteLinked')
                : t('categories.deleteAria', { name: item.name })}
            </TooltipContent>
          </Tooltip>
        </div>
      </ItemActions>
    </Item>
  )
}
