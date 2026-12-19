import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: HomePlaceholder
})

function HomePlaceholder() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">PhDDZ — TanStack Start</h1>
      <p className="mt-2 text-muted-foreground">Starter shell verified inside workspace.</p>
    </div>
  )
}
