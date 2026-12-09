import type { CategoryItemDto } from 'contracts'
import { Check, Pencil, Trash2, X } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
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
  onRename: (id: string, nextName: string) => Promise<void>
  onRequestDelete: (item: CategoryItemDto) => void
}

export default function CategoryRow({
  item,
  isSaving,
  onRename,
  onRequestDelete
}: CategoryRowProps) {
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
    await onRename(item.id, trimmed)
    setEditing(false)
  }

  const isLinked = item.linkedPapersCount > 0
  const linkedLabel =
    item.linkedPapersCount === 1
      ? '1 linked paper'
      : `${String(item.linkedPapersCount)} linked papers`

  if (editing) {
    return (
      <Item variant="muted" size="sm" className="rounded-none">
        <form onSubmit={handleSubmit} className="flex flex-1 items-center gap-2">
          <Input
            value={draftName}
            onChange={(event) => {
              setDraftName(event.target.value)
            }}
            aria-label={`Rename ${item.name}`}
            autoFocus
            className="bg-background"
          />
          <Button type="submit" size="sm" disabled={isSaving}>
            <Check aria-hidden="true" />
            <span>Save</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleCancel}
            aria-label="Cancel rename"
          >
            <X aria-hidden="true" />
          </Button>
        </form>
      </Item>
    )
  }

  return (
    <Item size="sm" className="rounded-none hover:bg-sidebar">
      <ItemContent>
        <ItemTitle>{item.name}</ItemTitle>
      </ItemContent>

      <ItemActions>
        <Badge variant="outline" className="text-muted-foreground tabular-nums">
          {linkedLabel}
        </Badge>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground"
          onClick={handleStartEdit}
        >
          <Pencil aria-hidden="true" />
          <span>Rename</span>
        </Button>

        <Tooltip>
          <TooltipTrigger
            render={
              <span className="inline-flex">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={isLinked}
                  aria-label={`Delete ${item.name}`}
                  onClick={() => {
                    onRequestDelete(item)
                  }}
                  className="text-destructive hover:text-destructive disabled:text-muted-foreground/50"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </span>
            }
          />
          <TooltipContent>
            {isLinked ? 'Cannot delete while linked to published papers' : `Delete ${item.name}`}
          </TooltipContent>
        </Tooltip>
      </ItemActions>
    </Item>
  )
}
