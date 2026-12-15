import { cn } from "cn"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import type { MouseEvent } from "react"

import { Button } from "./button"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "./pagination"

type PageToken = number | "ellipsis"

export interface PaginationBarLabels {
  navAria: string
  previous: string
  next: string
  previousAria: string
  nextAria: string
  morePages: string
  pageOf: string
  showingRange: string
  goToPageAria: (page: number) => string
}

export interface PaginationBarProps {
  page: number
  totalPages: number
  totalItems: number
  onPageChange: (nextPage: number) => void
  getPageHref?: ((page: number) => string) | undefined
  labels: PaginationBarLabels
  className?: string | undefined
}

function buildRange(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  const safePage = Math.min(totalPages, Math.max(1, currentPage))
  if (safePage <= 3) {
    return [1, 2, 3, 4, "ellipsis", totalPages]
  }
  if (safePage >= totalPages - 2) {
    return [1, "ellipsis", totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }
  return [1, "ellipsis", safePage - 1, safePage, safePage + 1, "ellipsis", totalPages]
}

function shouldInterceptAnchorClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.button === 0
  )
}

function PreviousControl({
  page,
  disabled,
  getPageHref,
  labels,
  onNavigate,
}: {
  page: number
  disabled: boolean
  getPageHref?: ((page: number) => string) | undefined
  labels: PaginationBarLabels
  onNavigate: (nextPage: number) => void
}) {
  const targetPage = Math.max(1, page - 1)

  if (disabled) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="default"
        disabled
        aria-label={labels.previousAria}
        className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:ps-2"
      >
        <ChevronLeftIcon data-icon="inline-start" className="rtl:rotate-180" aria-hidden="true" />
        <span className="hidden sm:inline">{labels.previous}</span>
      </Button>
    )
  }

  if (getPageHref) {
    return (
      <PaginationPrevious
        href={getPageHref(targetPage)}
        text={labels.previous}
        aria-label={labels.previousAria}
        onClick={(event) => {
          if (shouldInterceptAnchorClick(event)) {
            event.preventDefault()
            onNavigate(targetPage)
          }
        }}
      />
    )
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="default"
      aria-label={labels.previousAria}
      className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:ps-2"
      onClick={() => {
        onNavigate(targetPage)
      }}
    >
      <ChevronLeftIcon data-icon="inline-start" className="rtl:rotate-180" aria-hidden="true" />
      <span className="hidden sm:inline">{labels.previous}</span>
    </Button>
  )
}

function NextControl({
  page,
  totalPages,
  disabled,
  getPageHref,
  labels,
  onNavigate,
}: {
  page: number
  totalPages: number
  disabled: boolean
  getPageHref?: ((page: number) => string) | undefined
  labels: PaginationBarLabels
  onNavigate: (nextPage: number) => void
}) {
  const targetPage = Math.min(totalPages, page + 1)

  if (disabled) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="default"
        disabled
        aria-label={labels.nextAria}
        className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:pe-2"
      >
        <span className="hidden sm:inline">{labels.next}</span>
        <ChevronRightIcon data-icon="inline-end" className="rtl:rotate-180" aria-hidden="true" />
      </Button>
    )
  }

  if (getPageHref) {
    return (
      <PaginationNext
        href={getPageHref(targetPage)}
        text={labels.next}
        aria-label={labels.nextAria}
        onClick={(event) => {
          if (shouldInterceptAnchorClick(event)) {
            event.preventDefault()
            onNavigate(targetPage)
          }
        }}
      />
    )
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="default"
      aria-label={labels.nextAria}
      className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:pe-2"
      onClick={() => {
        onNavigate(targetPage)
      }}
    >
      <span className="hidden sm:inline">{labels.next}</span>
      <ChevronRightIcon data-icon="inline-end" className="rtl:rotate-180" aria-hidden="true" />
    </Button>
  )
}

function PageNumberControl({
  targetPage,
  isActive,
  getPageHref,
  ariaLabel,
  onNavigate,
}: {
  targetPage: number
  isActive: boolean
  getPageHref?: ((page: number) => string) | undefined
  ariaLabel: string
  onNavigate: (nextPage: number) => void
}) {
  if (getPageHref) {
    return (
      <PaginationLink
        href={getPageHref(targetPage)}
        isActive={isActive}
        size="default"
        aria-label={ariaLabel}
        className="min-w-8 min-h-8 px-2 tabular-nums"
        onClick={(event) => {
          if (shouldInterceptAnchorClick(event)) {
            event.preventDefault()
            if (!isActive) {
              onNavigate(targetPage)
            }
          }
        }}
      >
        {targetPage}
      </PaginationLink>
    )
  }

  return (
    <Button
      type="button"
      variant={isActive ? "outline" : "ghost"}
      size="default"
      aria-label={ariaLabel}
      aria-current={isActive ? "page" : undefined}
      data-slot="pagination-link"
      data-active={isActive}
      className="min-w-8 min-h-8 px-2 tabular-nums"
      onClick={() => {
        if (!isActive) {
          onNavigate(targetPage)
        }
      }}
    >
      {targetPage}
    </Button>
  )
}

function PaginationBar({
  page,
  totalPages,
  totalItems,
  onPageChange,
  getPageHref,
  labels,
  className,
}: PaginationBarProps) {
  if (totalPages <= 1 || totalItems <= 0) {
    return null
  }

  const tokens = buildRange(page, totalPages)

  return (
    <div
      data-slot="pagination-bar"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1",
        className
      )}
    >
      <p className="text-sm sm:text-xs text-muted-foreground tabular-nums text-center sm:text-start">
        {labels.showingRange}
      </p>

      <Pagination
        aria-label={labels.navAria}
        className="mx-0 w-auto justify-center sm:justify-end"
      >
        <PaginationContent className="gap-1">
          <PaginationItem>
            <PreviousControl
              page={page}
              disabled={page <= 1}
              getPageHref={getPageHref}
              labels={labels}
              onNavigate={onPageChange}
            />
          </PaginationItem>

          <PaginationItem className="sm:hidden px-2">
            <span className="text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
              {labels.pageOf}
            </span>
          </PaginationItem>

          {tokens.map((token, index) => (
            <PaginationItem
              key={token === "ellipsis" ? `ellipsis-${String(index)}` : `page-${String(token)}`}
              className="hidden sm:list-item"
            >
              {token === "ellipsis" ? (
                <PaginationEllipsis label={labels.morePages} />
              ) : (
                <PageNumberControl
                  targetPage={token}
                  isActive={token === page}
                  getPageHref={getPageHref}
                  ariaLabel={labels.goToPageAria(token)}
                  onNavigate={onPageChange}
                />
              )}
            </PaginationItem>
          ))}

          <PaginationItem>
            <NextControl
              page={page}
              totalPages={totalPages}
              disabled={page >= totalPages}
              getPageHref={getPageHref}
              labels={labels}
              onNavigate={onPageChange}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}

export { PaginationBar }
