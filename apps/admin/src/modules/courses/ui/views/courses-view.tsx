import type { CoursePackDto } from 'contracts'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  toast
} from 'ui'

import { useCategoryCatalog } from '@/modules/categories/hooks/use-categories'

import { useCourseFilters } from '../../hooks/use-course-filters'
import { useCoursePacks, useDeleteCoursePack } from '../../hooks/use-courses'
import { formatCoursePackLabel } from '../../lib/course-form-helpers'
import CourseFiltersBar from '../components/course-filters-bar'
import CoursePackSheet from '../components/course-pack-sheet'
import CoursePacksTable from '../components/course-packs-table'
import ManageSheetsSheet from '../components/manage-sheets-sheet'

function DeleteCoursePackDialog({
  pack,
  isDeleting,
  onClose,
  onConfirm
}: {
  pack: CoursePackDto | null
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const { t } = useTranslation()
  const label = pack ? formatCoursePackLabel(pack) : ''

  return (
    <AlertDialog
      open={pack !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('courses.deleteDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('courses.deleteDialogDescription', { label })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            {t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function CoursesPageHeader({
  packsLabel,
  onCreatePack
}: {
  packsLabel: string
  onCreatePack: () => void
}) {
  const { t } = useTranslation()

  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-baseline gap-3 min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{t('courses.title')}</h1>
        <span className="text-xs text-muted-foreground tabular-nums">{packsLabel}</span>
      </div>

      <Button type="button" size="lg" onClick={onCreatePack}>
        <Plus aria-hidden="true" />
        <span>{t('courses.newPack')}</span>
      </Button>
    </header>
  )
}

export default function CoursesView() {
  const { t } = useTranslation()
  const { displayFilters, apiFilters, hasActiveFilters, updateFilters, resetFilters } =
    useCourseFilters()
  const [packSheetOpen, setPackSheetOpen] = useState(false)
  const [editingPack, setEditingPack] = useState<CoursePackDto | null>(null)
  const [selectedPack, setSelectedPack] = useState<CoursePackDto | null>(null)
  const [pendingDelete, setPendingDelete] = useState<CoursePackDto | null>(null)

  const { data: packs = [], isLoading, isError, refetch } = useCoursePacks(apiFilters)
  const { data: allPacks = [] } = useCoursePacks({})
  const { data: catalog } = useCategoryCatalog()
  const deleteMutation = useDeleteCoursePack()

  const availableYears = useMemo(() => {
    const uniqueYears = Array.from(new Set(allPacks.map((pack) => pack.academicYear)))
    return uniqueYears.sort((left, right) => right.localeCompare(left))
  }, [allPacks])

  const managingPack = useMemo(() => {
    if (!selectedPack) {
      return null
    }
    return (
      allPacks.find((pack) => pack.id === selectedPack.id) ??
      packs.find((pack) => pack.id === selectedPack.id) ??
      selectedPack
    )
  }, [allPacks, packs, selectedPack])

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return
    }
    const label = formatCoursePackLabel(pendingDelete)
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      if (selectedPack?.id === pendingDelete.id) {
        setSelectedPack(null)
      }
      toast.add({ type: 'success', title: t('courses.deletedToast', { label }) })
      setPendingDelete(null)
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.unableToDelete')
      })
    }
  }

  const packsLabel =
    hasActiveFilters && allPacks.length > 0
      ? t('courses.packCountFiltered', { shown: packs.length, count: allPacks.length })
      : t('courses.packCount', { count: packs.length })

  return (
    <div className="px-6 md:px-8 py-6 flex flex-col gap-4">
      <CoursesPageHeader
        packsLabel={packsLabel}
        onCreatePack={() => {
          setEditingPack(null)
          setPackSheetOpen(true)
        }}
      />

      <CourseFiltersBar
        filters={displayFilters}
        universities={catalog?.universities ?? []}
        academicYears={availableYears}
        onChange={updateFilters}
        onReset={resetFilters}
      />

      <CoursePacksTable
        packs={packs}
        activePackId={selectedPack?.id ?? null}
        isLoading={isLoading}
        isError={isError}
        hasActiveFilters={hasActiveFilters}
        onRetry={() => {
          void refetch()
        }}
        onResetFilters={resetFilters}
        onCreatePack={() => {
          setEditingPack(null)
          setPackSheetOpen(true)
        }}
        onManageSheets={(pack) => {
          setSelectedPack(pack)
        }}
        onEdit={(pack) => {
          setEditingPack(pack)
          setPackSheetOpen(true)
        }}
        onRequestDelete={setPendingDelete}
      />

      <CoursePackSheet
        open={packSheetOpen}
        editingPack={editingPack}
        catalog={catalog}
        onClose={() => {
          setPackSheetOpen(false)
          setEditingPack(null)
        }}
        onCreated={(created) => {
          setPackSheetOpen(false)
          setEditingPack(null)
          setSelectedPack(created)
        }}
      />

      <ManageSheetsSheet
        pack={managingPack}
        onClose={() => {
          setSelectedPack(null)
        }}
      />

      <DeleteCoursePackDialog
        pack={pendingDelete}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
