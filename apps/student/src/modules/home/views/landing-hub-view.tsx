import type { PublicDiscoveryResponseDto, PublicSearchResponseDto } from 'contracts'
import type { LanguageCode } from 'i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import StudentIsland from '@/components/student-island'
import { fetchPublicSearchClient } from '@/lib/api'

import ActivitySection from '../components/activity-section'
import CommunitySection from '../components/community-section'
import HeroSearchSection from '../components/hero-search-section'
import MaterialsSpotlightSection from '../components/materials-spotlight-section'
import SectionWayfindingNav, {
  type LandingWayfindingItem
} from '../components/section-wayfinding-nav'
import WorkflowsSection from '../components/workflows-section'
import { useSectionStepScroll } from '../hooks/use-section-step-scroll'

const EMPTY_DISCOVERY: PublicDiscoveryResponseDto = {
  totals: { exams: 0, coursePacks: 0, universities: 0, materials: 0 },
  activeMaterials: [],
  activeUniversities: [],
  recentItems: []
}

function emptySearch(query = ''): PublicSearchResponseDto {
  return { query, exams: [], coursePacks: [], materials: [] }
}

function LandingWayfinding({
  discovery,
  visible,
  onNavigateSection
}: {
  discovery: PublicDiscoveryResponseDto
  visible: boolean
  onNavigateSection: (sectionId: string) => void
}) {
  const { t } = useTranslation()
  const hasHubs = discovery.activeMaterials.length > 0
  const hasActivity = discovery.recentItems.length > 0 || discovery.activeUniversities.length > 0
  const sections = useMemo<LandingWayfindingItem[]>(() => {
    const items: LandingWayfindingItem[] = [
      { id: 'hero', label: t('home.nav.hero') },
      { id: 'workflows', label: t('home.nav.workflows') }
    ]
    if (hasHubs) {
      items.push({ id: 'hubs', label: t('home.nav.hubs') })
    }
    if (hasActivity) {
      items.push({ id: 'activity', label: t('home.nav.activity') })
    }
    items.push({ id: 'community', label: t('home.nav.community') })
    return items
  }, [hasHubs, hasActivity, t])

  if (!visible) {
    return null
  }
  return <SectionWayfindingNav sections={sections} onNavigateSection={onNavigateSection} />
}

interface LandingHubViewProps {
  initialDiscovery: PublicDiscoveryResponseDto | null
  initialQuery: string
  initialSearch: PublicSearchResponseDto | null
  initialLanguage?: LanguageCode
}

function useLandingSearch(initialQuery: string, initialSearch: PublicSearchResponseDto | null) {
  const [query, setQuery] = useState(initialQuery)
  const [searchResults, setSearchResults] = useState<PublicSearchResponseDto>(
    initialSearch ?? emptySearch(initialQuery)
  )
  const [isSearching, setIsSearching] = useState(
    initialQuery.trim().length > 0 && initialSearch === null
  )
  const [hasSearchError, setHasSearchError] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const isFirstRender = useRef(true)
  const trimmedQuery = query.trim()

  useEffect(() => {
    function handlePopState(): void {
      const next = new URLSearchParams(window.location.search).get('q')?.trim() ?? ''
      setQuery(next)
      if (!next) {
        setSearchResults(emptySearch(''))
        setIsSearching(false)
        setHasSearchError(false)
      } else {
        setIsSearching(true)
        setHasSearchError(false)
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  function handleQueryChange(next: string): void {
    const nextTrimmed = next.trim()
    setQuery(next)
    if (!nextTrimmed) {
      setSearchResults(emptySearch(''))
      setIsSearching(false)
      setHasSearchError(false)
      return
    }
    if (nextTrimmed !== trimmedQuery) {
      setIsSearching(true)
      setHasSearchError(false)
    }
  }

  useEffect(() => {
    const nextUrl = trimmedQuery ? `/?q=${encodeURIComponent(trimmedQuery)}` : '/'
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(window.history.state, '', nextUrl)
    }

    if (isFirstRender.current) {
      isFirstRender.current = false
      if (initialSearch !== null || !trimmedQuery) {
        return
      }
    }

    if (!trimmedQuery) {
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setIsSearching(true)
      setHasSearchError(false)
      fetchPublicSearchClient(trimmedQuery, controller.signal)
        .then((nextResults) => {
          setSearchResults(nextResults)
          setIsSearching(false)
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === 'AbortError') {
            return
          }
          setHasSearchError(true)
          setIsSearching(false)
        })
    }, 180)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedQuery, initialSearch, retryNonce])

  function retrySearch(): void {
    setIsSearching(true)
    setHasSearchError(false)
    setRetryNonce((current) => current + 1)
  }

  return {
    query,
    trimmedQuery,
    searchResults,
    isSearching,
    hasSearchError,
    handleQueryChange,
    retrySearch
  }
}

function LandingHubContent({
  initialDiscovery,
  initialQuery,
  initialSearch
}: Omit<LandingHubViewProps, 'initialLanguage'>) {
  const discovery = initialDiscovery ?? EMPTY_DISCOVERY
  const {
    query,
    trimmedQuery,
    searchResults,
    isSearching,
    hasSearchError,
    handleQueryChange,
    retrySearch
  } = useLandingSearch(initialQuery, initialSearch)

  const highlightExam = discovery.recentItems.find((entry) => entry.kind === 'exam')?.exam
  const isSearchingView = trimmedQuery.length > 0
  const { scrollToSection } = useSectionStepScroll(!isSearchingView)

  return (
    <div data-landing-hub={isSearchingView ? 'searching' : 'browse'} className="flex flex-col">
      <LandingWayfinding
        discovery={discovery}
        visible={!isSearchingView}
        onNavigateSection={scrollToSection}
      />
      <HeroSearchSection
        totals={discovery.totals}
        query={query}
        searchResults={searchResults}
        isSearching={isSearching}
        hasSearchError={hasSearchError}
        onQueryChange={handleQueryChange}
        onRetrySearch={retrySearch}
        onExploreSection={scrollToSection}
      />
      <WorkflowsSection totals={discovery.totals} highlightExam={highlightExam} />
      <MaterialsSpotlightSection
        materials={discovery.activeMaterials}
        totalMaterials={discovery.totals.materials}
      />
      <ActivitySection
        recentItems={discovery.recentItems}
        activeUniversities={discovery.activeUniversities}
      />
      <CommunitySection />
    </div>
  )
}

export default function LandingHubView({
  initialDiscovery,
  initialQuery,
  initialSearch,
  initialLanguage
}: LandingHubViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <LandingHubContent
        initialDiscovery={initialDiscovery}
        initialQuery={initialQuery}
        initialSearch={initialSearch}
      />
    </StudentIsland>
  )
}
