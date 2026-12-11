import type { ReactNode } from 'react'
import { cn } from 'ui'

interface LandingSectionProps {
  id: string
  labelledBy: string
  tone?: 'default' | 'muted'
  layout?: 'band' | 'hero'
  children: ReactNode
}

/**
 * Shared full-viewport band wrapper for `/` landing sections so every section
 * consistently fills the screen height below the sticky header.
 */
export default function LandingSection({
  id,
  labelledBy,
  tone = 'default',
  layout = 'band',
  children
}: LandingSectionProps) {
  return (
    <section
      id={id}
      data-landing-section={id}
      aria-labelledby={labelledBy}
      className={cn(
        'w-full min-h-[calc(100svh-var(--header-height))] snap-start px-4 sm:px-6 flex flex-col',
        tone === 'muted' ? 'bg-muted/60 border-y border-border' : 'bg-background',
        layout === 'hero'
          ? 'pt-10 pb-12 items-center justify-between gap-8'
          : 'py-14 sm:py-20 justify-center'
      )}
    >
      {layout === 'hero' ? children : <div className="landing-band-reveal w-full">{children}</div>}
    </section>
  )
}
