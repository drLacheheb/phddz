import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { type ErrorComponentProps, Link, useRouter } from '@tanstack/react-router'
import { AlertCircle } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, buttonVariants, Card, CardDescription, CardFooter, CardHeader, cn } from 'ui'

export default function RouteErrorView({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()

  useEffect(() => {
    queryErrorResetBoundary.reset()
  }, [queryErrorResetBoundary])

  useEffect(() => {
    console.error('Admin route error:', error)
  }, [error])

  return (
    <main className="min-h-svh bg-muted/40 flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center gap-2.5">
          <div className="size-10 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-base font-semibold tracking-tight">
            {t('errors.somethingWrong')}
          </h1>
          <CardDescription>
            {error instanceof Error ? error.message : t('errors.unexpectedError')}
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center gap-2">
          <Button
            type="button"
            onClick={() => {
              queryErrorResetBoundary.reset()
              reset()
              void router.invalidate()
            }}
          >
            {t('errors.tryAgain')}
          </Button>
          <Link to="/exams" className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}>
            {t('errors.goToExams')}
          </Link>
        </CardFooter>
      </Card>
    </main>
  )
}
