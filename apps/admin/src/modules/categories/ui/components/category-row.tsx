import type { CategoryItemDto } from 'contracts'
import { Check, Pencil, Trash2, X } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  Input,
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
  isSaving: boolean
  onRename: (id: string, nextName: string) => Promise<boolean>
  onRequestDelete: (item: CategoryItemDto) => void
}

export default function CategoryRow({
  item,
  isSaving,
  onRename,
  onRequestDelete
}: CategoryRowProps) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [draftName, setDraftName] = useState(item.name)

  function handleStartEdit() {
    setDraftName(item.name)
    setEditing(true)
  }

  function handleCancel() {
    setDraftName(item.name)
    setEditing(false)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = draftName.trim()
    if (trimmed.length === 0 || trimmed === item.name) {
      setEditing(false)
      return
    }
    const succeeded = await onRename(item.id, trimmed)
    if (succeeded) {
      setEditing(false)
    }
  }

  const isLinked = item.linkedPapersCount > 0
  const linkedLabel = t('categories.linkedPaper', { count: item.linkedPapersCount })

  if (editing) {
    return (
      <Item variant="muted" size="sm" className="rounded-none">
        <form onSubmit={handleSubmit} className="flex flex-1 min-w-0 items-center gap-2">
          <Input
            value={draftName}
            onChange={(event) => {
              setDraftName(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                handleCancel()
              }
            }}
            aria-label={t('categories.renameAria', { name: item.name })}
            autoFocus
          />
          <Button type="submit" size="sm" disabled={isSaving}>
            <Check aria-hidden="true" />
            <span>{t('common.save')}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleCancel}
            aria-label={t('categories.cancelRename')}
          >
            <X aria-hidden="true" />
          </Button>
        </form>
      </Item>
    )
  }

  return (
    <Item size="sm" className="rounded-none hover:bg-muted/50">
      <ItemContent>
        <ItemTitle>{item.name}</ItemTitle>
      </ItemContent>

      <ItemActions>
        <Badge variant="outline" className="tabular-nums">
          {linkedLabel}
        </Badge>

        <Button type="button" variant="ghost" size="sm" onClick={handleStartEdit}>
          <Pencil aria-hidden="true" />
          <span>{t('categories.rename')}</span>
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
      </ItemActions>
    </Item>
  )
}
