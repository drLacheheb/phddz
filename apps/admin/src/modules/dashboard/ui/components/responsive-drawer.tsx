import { useLocale } from 'i18n'
import { X } from 'lucide-react'
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  cn,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  useIsMobile
} from 'ui'

const ResponsiveDrawerContext = createContext(false)

interface ResponsiveDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  size?: 'default' | 'wide'
  header: ReactNode
  children: ReactNode
}

export function ResponsiveDrawer({
  open,
  onOpenChange,
  size = 'default',
  header,
  children
}: ResponsiveDrawerProps) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <ResponsiveDrawerContext.Provider value={true}>
        <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
          <DrawerContent flush>
            <div className="flex shrink-0 items-start justify-between gap-3 border-b px-5 pt-2.5 pb-3.5">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">{header}</div>
              <DrawerClose
                render={
                  <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 -mt-1" />
                }
              >
                <X aria-hidden="true" />
                <span className="sr-only">{t('common.close')}</span>
              </DrawerClose>
            </div>
            {children}
          </DrawerContent>
        </Drawer>
      </ResponsiveDrawerContext.Provider>
    )
  }

  const widthClass =
    size === 'wide'
      ? 'data-[side=left]:sm:max-w-sheet-wide data-[side=right]:sm:max-w-sheet-wide'
      : 'data-[side=left]:sm:max-w-sheet data-[side=right]:sm:max-w-sheet'

  return (
    <ResponsiveDrawerContext.Provider value={false}>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={isRtl ? 'left' : 'right'}
          closeLabel={t('common.close')}
          className={cn('w-full p-0', widthClass)}
        >
          <SheetHeader className="px-6 pe-12 py-4 border-b gap-1">{header}</SheetHeader>
          {children}
        </SheetContent>
      </Sheet>
    </ResponsiveDrawerContext.Provider>
  )
}

export function ResponsiveDrawerTitle({
  className,
  children,
  ...props
}: ComponentProps<typeof SheetTitle>) {
  const isMobile = useContext(ResponsiveDrawerContext)
  if (isMobile) {
    return (
      <DrawerTitle className={cn('text-base font-semibold', className)} {...props}>
        {children}
      </DrawerTitle>
    )
  }
  return (
    <SheetTitle className={cn('text-base font-semibold', className)} {...props}>
      {children}
    </SheetTitle>
  )
}

export function ResponsiveDrawerDescription({
  className,
  children,
  ...props
}: ComponentProps<typeof SheetDescription>) {
  const isMobile = useContext(ResponsiveDrawerContext)
  if (isMobile) {
    return (
      <DrawerDescription className={cn('text-xs', className)} {...props}>
        {children}
      </DrawerDescription>
    )
  }
  return (
    <SheetDescription className={cn('text-xs', className)} {...props}>
      {children}
    </SheetDescription>
  )
}

export function ResponsiveDrawerFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <SheetFooter
      className={cn(
        'border-t px-5 md:px-6 py-4 flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2 shrink-0',
        className
      )}
      {...props}
    />
  )
}
