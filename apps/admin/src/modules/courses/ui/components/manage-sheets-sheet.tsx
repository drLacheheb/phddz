import {
  COURSE_SHEET_CATEGORIES,
  type CoursePackDetailDto,
  type CoursePackDto,
  type CourseSheetCategory,
  type CourseSheetDto
} from 'contracts'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Tabs, TabsContent, TabsList, TabsTrigger, toast } from 'ui'

import AdminPdfPreviewModal from '@/modules/dashboard/ui/components/admin-pdf-preview-modal'
import {
  ResponsiveDrawer,
  ResponsiveDrawerDescription,
  ResponsiveDrawerFooter,
  ResponsiveDrawerTitle
} from '@/modules/dashboard/ui/components/responsive-drawer'

import {
  useAddCourseSheets,
  useCoursePackDetail,
  useDeleteCourseSheet,
  useReorderCourseSheets,
  useUpdateCourseSheet
} from '../../hooks/use-courses'
import { formatCoursePackSubtitle, moveItemInList } from '../../lib/course-form-helpers'
import { DeleteSheetDialog, SheetCategoryList } from './sheet-category-list'
import SheetUploadDropzone from './sheet-upload-dropzone'

interface ManageSheetsSheetProps {
  pack: CoursePackDto | null
  onClose: () => void
}

function getCategoryCounts(pack: CoursePackDto, detail: CoursePackDetailDto | undefined) {
  return detail?.counts ?? pack.counts
}

function useSheetDrawerMutations({
  packId,
  activeCategory,
  categoryLabel,
  visibleSheets
}: {
  packId: string
  activeCategory: CourseSheetCategory
  categoryLabel: string
  visibleSheets: CourseSheetDto[]
}) {
  const { t } = useTranslation()
  const addMutation = useAddCourseSheets()
  const updateMutation = useUpdateCourseSheet()
  const reorderMutation = useReorderCourseSheets()
  const deleteMutation = useDeleteCourseSheet()

  async function uploadFiles(files: File[]) {
    try {
      const result = await addMutation.mutateAsync({
        coursePackId: packId,
        category: activeCategory,
        files
      })
      toast.add({
        type: 'success',
        title: t('courses.sheets.uploadedToast', {
          count: result.items.length,
          category: categoryLabel
        })
      })
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.sheets.uploadError')
      })
    }
  }

  async function reorder(fromIndex: number, toIndex: number) {
    const nextOrder = moveItemInList(visibleSheets, fromIndex, toIndex)
    try {
      await reorderMutation.mutateAsync({
        coursePackId: packId,
        category: activeCategory,
        sheetIds: nextOrder.map((item) => item.id)
      })
      toast.add({ type: 'success', title: t('courses.sheets.reorderedToast') })
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.sheets.reorderError')
      })
    }
  }

  async function rename(sheetId: string, nextTitle: string): Promise<boolean> {
    try {
      const updated = await updateMutation.mutateAsync({
        coursePackId: packId,
        sheetId,
        title: nextTitle
      })
      toast.add({
        type: 'success',
        title: t('courses.sheets.renamedToast', { title: updated.title })
      })
      return true
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.sheets.renameError')
      })
      return false
    }
  }

  async function replacePdf(sheet: CourseSheetDto, file: File) {
    try {
      await updateMutation.mutateAsync({
        coursePackId: packId,
        sheetId: sheet.id,
        replacementFile: file
      })
      toast.add({
        type: 'success',
        title: t('courses.sheets.replacedToast', { title: sheet.title })
      })
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.sheets.replaceError')
      })
    }
  }

  async function remove(sheet: CourseSheetDto): Promise<boolean> {
    try {
      await deleteMutation.mutateAsync({ coursePackId: packId, sheetId: sheet.id })
      toast.add({
        type: 'success',
        title: t('courses.sheets.deletedToast', { title: sheet.title })
      })
      return true
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.sheets.deleteError')
      })
      return false
    }
  }

  return {
    isUploading: addMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isBusy: updateMutation.isPending || reorderMutation.isPending || deleteMutation.isPending,
    uploadFiles,
    reorder,
    rename,
    replacePdf,
    remove
  }
}

function ManageSheetsDrawerBody({ pack, onClose }: { pack: CoursePackDto; onClose: () => void }) {
  const { t } = useTranslation()
  const [activeCategory, setActiveCategory] = useState<CourseSheetCategory>('td')
  const [pendingDelete, setPendingDelete] = useState<CourseSheetDto | null>(null)
  const [previewSheet, setPreviewSheet] = useState<CourseSheetDto | null>(null)
  const { data: detail, isLoading, isError, refetch } = useCoursePackDetail(pack.id)

  const counts = getCategoryCounts(pack, detail)
  const categoryLabel = t(`courses.sheets.tabs.${activeCategory}`)
  const visibleSheets = (detail?.sheets ?? []).filter((sheet) => sheet.category === activeCategory)
  const actions = useSheetDrawerMutations({
    packId: pack.id,
    activeCategory,
    categoryLabel,
    visibleSheets
  })

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return
    }
    if (await actions.remove(pendingDelete)) {
      setPendingDelete(null)
    }
  }

  return (
    <>
      <div className="flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden">
        <div className="px-5 md:px-6 py-4 md:py-5 flex flex-col gap-4 md:flex-1 md:overflow-y-auto">
          <Tabs
            value={activeCategory}
            onValueChange={(value) => {
              setActiveCategory(value as CourseSheetCategory)
            }}
            className="gap-4"
          >
            <TabsList
              aria-label={t('courses.sheets.categoriesAria')}
              className="grid w-full grid-cols-3"
            >
              {COURSE_SHEET_CATEGORIES.map((category) => (
                <TabsTrigger key={category} value={category} className="tabular-nums">
                  {t(`courses.sheets.tabs.${category}`)} ({String(counts[category])})
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value={activeCategory} className="flex flex-col gap-4">
              <SheetUploadDropzone
                categoryLabel={categoryLabel}
                isUploading={actions.isUploading}
                onUploadFiles={actions.uploadFiles}
              />

              <SheetCategoryList
                sheets={visibleSheets}
                categoryLabel={categoryLabel}
                isLoading={isLoading}
                isError={isError}
                isBusy={actions.isBusy}
                onRetry={() => {
                  void refetch()
                }}
                onReorder={actions.reorder}
                onPreview={setPreviewSheet}
                onRename={actions.rename}
                onReplacePdf={actions.replacePdf}
                onRequestDelete={setPendingDelete}
              />
            </TabsContent>
          </Tabs>
        </div>

        <ResponsiveDrawerFooter>
          <Button type="button" onClick={onClose}>
            {t('common.done')}
          </Button>
        </ResponsiveDrawerFooter>
      </div>

      <DeleteSheetDialog
        sheet={pendingDelete}
        isDeleting={actions.isDeleting}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />

      <AdminPdfPreviewModal
        document={
          previewSheet
            ? {
                title: previewSheet.title,
                inlineUrl: `/api/admin/courses/${pack.id}/sheets/${previewSheet.id}/file`,
                viewerTitle: previewSheet.title
              }
            : null
        }
        onClose={() => {
          setPreviewSheet(null)
        }}
      />
    </>
  )
}

export default function ManageSheetsSheet({ pack, onClose }: ManageSheetsSheetProps) {
  const { t } = useTranslation()

  return (
    <ResponsiveDrawer
      open={pack !== null}
      size="wide"
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
      header={
        pack && (
          <>
            <ResponsiveDrawerTitle>
              {t('courses.sheets.drawerTitle', { material: pack.materialName })}
            </ResponsiveDrawerTitle>
            <ResponsiveDrawerDescription className="tabular-nums">
              <span dir="ltr">{formatCoursePackSubtitle(pack)}</span>
            </ResponsiveDrawerDescription>
          </>
        )
      }
    >
      {pack && <ManageSheetsDrawerBody key={pack.id} pack={pack} onClose={onClose} />}
    </ResponsiveDrawer>
  )
}
