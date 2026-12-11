import type { ReactNode } from 'react'
import { cn } from 'ui'

type LandingLayout = 'band' | 'hero' | 'search'

const LAYOUT_CLASSES: Record<LandingLayout, string> = {
  band: 'py-8 sm:py-12 justify-center',
  hero: 'pt-10 pb-12 items-center justify-between gap-8',
  search: 'pt-8 pb-12 items-center justify-start gap-8'
}

interface LandingSectionProps {
  id: string
  labelledBy: string
  tone?: 'default' | 'muted'
  layout?: LandingLayout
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
        'w-full min-h-[calc(100svh-var(--header-height))] px-4 sm:px-6 flex flex-col',
        tone === 'muted' ? 'bg-muted/60 border-y border-border' : 'bg-background',
        LAYOUT_CLASSES[layout]
      )}
    >
      {layout === 'band' ? <div className="landing-band-reveal w-full">{children}</div> : children}
    </section>
  )
}
