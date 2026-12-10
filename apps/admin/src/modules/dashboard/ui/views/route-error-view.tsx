import { Link } from '@tanstack/react-router'
import { AlertCircle } from 'lucide-react'
import { useEffect } from 'react'
import { Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from 'ui'

interface RouteErrorViewProps {
  error: unknown
  reset: () => void
}

export default function RouteErrorView({ error, reset }: RouteErrorViewProps) {
  useEffect(() => {
    console.error('Admin route error:', error)
  }, [error])

  return (
    <main className="min-h-screen bg-muted/40 flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center gap-2">
          <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>
            {error instanceof Error
              ? error.message
              : 'An unexpected error occurred while loading this page.'}
          </CardDescription>
        </CardHeader>
        <CardContent />
        <CardFooter className="justify-center gap-2">
          <Button type="button" onClick={reset}>
            Try Again
          </Button>
          <Button variant="outline" render={<Link to="/exams" />} nativeButton={false}>
            Go to PhD Exams
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
