import { useLocale } from 'i18n'
import { type MouseEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn, Tooltip, TooltipContent, TooltipTrigger } from 'ui'

export interface LandingWayfindingItem {
  id: string
  label: string
}

interface SectionWayfindingNavProps {
  sections: readonly LandingWayfindingItem[]
  onNavigateSection?: (sectionId: string) => void
}

export default function SectionWayfindingNav({
  sections,
  onNavigateSection
}: SectionWayfindingNavProps) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()
  const [activeId, setActiveId] = useState(sections[0]?.id ?? 'hero')

  useEffect(() => {
    const targets = sections
      .map((section) => document.querySelector(`[data-landing-section="${section.id}"]`))
      .filter((node): node is Element => node !== null)

    if (targets.length === 0) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const matchedId = entry.target.getAttribute('data-landing-section')
            if (matchedId) {
              setActiveId(matchedId)
            }
          }
        }
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    )

    for (const target of targets) {
      observer.observe(target)
    }

    return () => {
      observer.disconnect()
    }
  }, [sections])

  if (sections.length <= 1) {
    return null
  }

  function handleJump(event: MouseEvent<HTMLAnchorElement>, sectionId: string) {
    event.preventDefault()
    if (onNavigateSection) {
      onNavigateSection(sectionId)
      setActiveId(sectionId)
      return
    }
    const target = document.getElementById(sectionId)
    if (!target) {
      return
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    setActiveId(sectionId)
  }

  return (
    <nav
      aria-label={t('home.nav.sectionsAria')}
      className="fixed top-1/2 -translate-y-1/2 end-4 z-10 hidden xl:flex flex-col items-center gap-0.5 rounded-full border border-border bg-background p-1"
    >
      {sections.map((section) => {
        const isActive = activeId === section.id
        return (
          <Tooltip key={section.id}>
            <TooltipTrigger
              render={
                <a
                  href={`#${section.id}`}
                  aria-label={section.label}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={(event) => {
                    handleJump(event, section.id)
                  }}
                  className="size-7 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <span
                aria-hidden="true"
                className={cn(
                  'block w-1.5 rounded-full transition-all duration-150',
                  isActive
                    ? 'h-5 bg-foreground'
                    : 'h-1.5 bg-muted-foreground/45 hover:bg-muted-foreground'
                )}
              />
            </TooltipTrigger>
            <TooltipContent side={isRtl ? 'right' : 'left'}>{section.label}</TooltipContent>
          </Tooltip>
        )
      })}
    </nav>
  )
}
