import { RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { Button } from './button'
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from './drawer'

export interface MobileFilterDrawerLabels {
  filters: string
  filtersCountAria: string
  reset: string
  close: string
  done: string
  showResults: string
}

interface MobileFilterDrawerProps {
  activeCount: number
  hasResultsLabel?: boolean
  labels: MobileFilterDrawerLabels
  onReset: () => void
  children: ReactNode
}

export function MobileFilterDrawer({
  activeCount,
  hasResultsLabel = false,
  labels,
  onReset,
  children
}: MobileFilterDrawerProps) {
  const [open, setOpen] = useState(false)
  const triggerAriaLabel = activeCount > 0 ? labels.filtersCountAria : labels.filters
  const submitLabel = hasResultsLabel ? labels.showResults : labels.done

  return (
    <div className="sm:hidden shrink-0">
      <Button
        type="button"
        variant={activeCount > 0 ? 'secondary' : 'outline'}
        size="lg"
        className="h-10 px-3 gap-1.5 text-xs"
        aria-label={triggerAriaLabel}
        onClick={() => {
          setOpen(true)
        }}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden="true" />
        <span>{labels.filters}</span>
        {activeCount > 0 && (
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-primary text-primary-foreground text-xs font-medium tabular-nums"
          >
            {String(activeCount)}
          </span>
        )}
      </Button>

      <Drawer open={open} onOpenChange={setOpen} showSwipeHandle>
        <DrawerContent flush>
          <DrawerHeader className="flex flex-row items-center justify-between gap-2 border-b border-border pb-3 text-start">
            <DrawerTitle>{labels.filters}</DrawerTitle>
            <div className="flex items-center gap-1">
              {activeCount > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={onReset}>
                  <RotateCcw aria-hidden="true" />
                  <span>{labels.reset}</span>
                </Button>
              )}
              <DrawerClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={labels.close}
                  />
                }
              >
                <X aria-hidden="true" />
              </DrawerClose>
            </div>
          </DrawerHeader>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-4">
            {children}
          </div>

          <DrawerFooter className="border-t border-border pt-3">
            <Button
              type="button"
              variant="default"
              size="lg"
              className="w-full"
              onClick={() => {
                setOpen(false)
              }}
            >
              {submitLabel}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
