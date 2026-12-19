import type { ArchiveTotalsDto, PublicSearchResponseDto } from 'contracts'
import { ArrowRight, Search, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  buttonVariants,
  cn,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from 'ui'

import LandingSection from './landing-section'
import SearchResultsPanel from './search-results-panel'

const TRY_QUERIES = ['USTHB 2025', 'Compilation S5', 'Machine Learning'] as const

interface HeroSearchSectionProps {
  totals: ArchiveTotalsDto
  query: string
  searchResults: PublicSearchResponseDto
  isSearching: boolean
  hasSearchError: boolean
  onQueryChange: (next: string) => void
  onRetrySearch: () => void
  onExploreSection?: (sectionId: string) => void
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
}

interface HeroSearchBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>
  query: string
  hasQuery: boolean
  onQueryChange: (next: string) => void
}

function HeroSearchBar({ inputRef, query, hasQuery, onQueryChange }: HeroSearchBarProps) {
  const { t } = useTranslation()
  return (
    <div className="w-full max-w-2xl flex flex-col items-center gap-2.5 pt-1">
      <InputGroup className="h-12 sm:h-11 w-full bg-background">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          ref={inputRef}
          type="search"
          aria-label={t('home.hero.searchLabel')}
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value)
          }}
          placeholder={t('home.hero.searchPlaceholder')}
          className="text-base sm:text-sm"
        />
        {hasQuery && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              aria-label={t('home.hero.clearSearch')}
              onClick={() => {
                onQueryChange('')
                inputRef.current?.focus()
              }}
            >
              <X aria-hidden="true" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="text-xs text-muted-foreground">{t('home.hero.tryLabel')}</span>
        {TRY_QUERIES.map((sample) => (
          <Button
            key={sample}
            type="button"
            variant="secondary"
            size="xs"
            dir="ltr"
            onClick={() => {
              onQueryChange(sample)
            }}
          >
            {sample}
          </Button>
        ))}
      </div>
    </div>
  )
}

function HeroPrimaryCtas() {
  const { t } = useTranslation()
  return (
    <div className="w-full sm:w-auto flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3 pt-1">
      <a
        href="/exams"
        data-astro-prefetch="hover"
        className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'w-full sm:w-auto px-4')}
      >
        <span>{t('home.hero.browseExams')}</span>
        <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
      </a>
      <a
        href="/courses"
        data-astro-prefetch="hover"
        className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full sm:w-auto px-4')}
      >
        <span>{t('home.hero.browseCourses')}</span>
        <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
      </a>
    </div>
  )
}

export default function HeroSearchSection({
  totals,
  query,
  searchResults,
  isSearching,
  hasSearchError,
  onQueryChange,
  onRetrySearch,
  onExploreSection
}: HeroSearchSectionProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const hasQuery = query.trim().length > 0

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === '/' && !isEditableElement(event.target)) {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const statsSummary = t('home.totalsSummary', {
    exams: t('home.examCount', { count: totals.exams }),
    coursePacks: t('home.packCount', { count: totals.coursePacks }),
    universities: t('home.universityCount', { count: totals.universities })
  })

  return (
    <LandingSection id="hero" labelledBy="hero-title" layout={hasQuery ? 'search' : 'hero'}>
      {!hasQuery && <div className="h-2" aria-hidden="true" />}

      <div className="w-full max-w-hero mx-auto flex flex-col items-center text-center gap-5">
        <Badge variant="secondary" className="px-3 py-1 tabular-nums">
          {statsSummary}
        </Badge>

        <div className="flex flex-col items-center gap-3">
          <h1
            id="hero-title"
            className="text-fluid-display font-semibold tracking-tight text-balance"
          >
            {t('home.hero.title')}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-[60ch] text-pretty">
            {t('home.hero.subtitle')}
          </p>
        </div>

        <HeroSearchBar
          inputRef={inputRef}
          query={query}
          hasQuery={hasQuery}
          onQueryChange={onQueryChange}
        />

        {hasQuery ? (
          <SearchResultsPanel
            results={searchResults}
            isLoading={isSearching}
            hasError={hasSearchError}
            onRetry={onRetrySearch}
            onClearSearch={() => {
              onQueryChange('')
              inputRef.current?.focus()
            }}
          />
        ) : (
          <HeroPrimaryCtas />
        )}
      </div>

      {!hasQuery && (
        <a
          href="#workflows"
          onClick={(event) => {
            if (onExploreSection) {
              event.preventDefault()
              onExploreSection('workflows')
            }
          }}
          className="min-h-11 sm:min-h-0 px-3 sm:px-0 inline-flex items-center text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {t('home.hero.scrollCue')}
        </a>
      )}
    </LandingSection>
  )
}
