import { useTranslation } from 'react-i18next'
import { Skeleton } from 'ui'

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

export function AdminLayoutSkeleton() {
  const { t } = useTranslation()

  return (
    <div role="status" aria-busy="true" className="min-h-svh flex bg-background">
      <span className="sr-only">{t('common.verifyingSession')}</span>

      <aside className="hidden md:flex w-sidebar-rail shrink-0 flex-col border-e bg-sidebar p-3 gap-4">
        <div className="flex items-center gap-2 px-1 py-1">
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-4 w-24" />
        </div>

        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>

        <div className="mt-auto border-t pt-3 flex flex-col gap-2">
          <Skeleton className="h-3.5 w-36" />
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-6 w-20" />
            <div className="flex items-center gap-1">
              <Skeleton className="size-6" />
              <Skeleton className="size-6" />
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 px-6 md:px-8 py-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-8 w-28" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-7 flex-1 min-w-sidebar-rail max-w-md" />
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-7 w-20" />
        </div>

        <div className="rounded-md border overflow-hidden divide-y">
          <div className="h-10 px-4 flex items-center gap-4">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-12" />
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-12" />
            <Skeleton className="h-3.5 w-24 ms-auto" />
          </div>
          {SKELETON_ROWS.map((row) => (
            <div key={row} className="px-4 py-3 flex items-center gap-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-5 w-10 rounded-full" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-12" />
              <div className="hidden sm:flex items-center gap-1.5">
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <div className="ms-auto flex items-center gap-1">
                <Skeleton className="size-7" />
                <Skeleton className="size-7" />
                <Skeleton className="size-7" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
