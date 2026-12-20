import type { PaginationMetaDto } from 'contracts/client'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { PaginationBar } from 'ui'

function scrollAfterPageChange(target?: HTMLElement | null): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const behavior: ScrollBehavior = reducedMotion ? 'auto' : 'smooth'
  if (target) {
    target.scrollIntoView({ behavior, block: 'start' })
    return
  }
  window.scrollTo({ top: 0, behavior })
}

interface ArchivePaginationProps {
  pagination: PaginationMetaDto
  onPageChange: (nextPage: number) => void
  getPageHref?: ((page: number) => string) | undefined
  scrollTargetRef?: RefObject<HTMLElement | null> | undefined
  className?: string | undefined
}

export default function ArchivePagination({
  pagination,
  onPageChange,
  getPageHref,
  scrollTargetRef,
  className
}: ArchivePaginationProps) {
  const { t } = useTranslation()

  if (pagination.totalPages <= 1 || pagination.totalItems <= 0) {
    return null
  }

  const start = (pagination.page - 1) * pagination.pageSize + 1
  const end = Math.min(pagination.totalItems, pagination.page * pagination.pageSize)

  return (
    <PaginationBar
      page={pagination.page}
      totalPages={pagination.totalPages}
      totalItems={pagination.totalItems}
      getPageHref={getPageHref}
      className={className}
      onPageChange={(nextPage) => {
        onPageChange(nextPage)
        scrollAfterPageChange(scrollTargetRef?.current)
      }}
      labels={{
        navAria: t('pagination.navAria'),
        previous: t('pagination.previous'),
        next: t('pagination.next'),
        previousAria: t('pagination.previousAria'),
        nextAria: t('pagination.nextAria'),
        morePages: t('pagination.morePages'),
        pageOf: t('pagination.pageOf', {
          page: pagination.page,
          totalPages: pagination.totalPages
        }),
        showingRange: t('pagination.showingRange', {
          start,
          end,
          total: pagination.totalItems
        }),
        goToPageAria: (targetPage) => t('pagination.goToPageAria', { page: targetPage })
      }}
    />
  )
}
