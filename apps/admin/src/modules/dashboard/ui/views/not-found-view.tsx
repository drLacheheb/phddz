import { Link } from '@tanstack/react-router'
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'ui'

export default function NotFoundView() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Empty className="max-w-sm border">
        <EmptyHeader>
          <EmptyTitle>Page not found</EmptyTitle>
          <EmptyDescription>The requested admin route does not exist.</EmptyDescription>
        </EmptyHeader>
        <Button render={<Link to="/exams" />} nativeButton={false}>
          Back to PhD Exams
        </Button>
      </Empty>
    </main>
  )
}
