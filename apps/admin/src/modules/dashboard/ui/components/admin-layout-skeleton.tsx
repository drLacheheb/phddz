import { Spinner } from 'ui'

export function AdminLayoutSkeleton() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Spinner className="size-6" />
        <span className="text-xs font-medium">Verifying admin session...</span>
      </div>
    </div>
  )
}
