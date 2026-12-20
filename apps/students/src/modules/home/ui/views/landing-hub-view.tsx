import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import type { PublicSearchResponseDto } from 'contracts/client'

import { homeDiscoveryQueryOptions, homeSearchQueryOptions } from '@/modules/home/lib/home-queries'
import { useDebouncedSearch } from '@/modules/shell/hooks/use-debounced-search'

import ActivitySection from '../components/activity-section'
import CommunitySection from '../components/community-section'
import HeroSearchSection from '../components/hero-search-section'
import MaterialsSpotlightSection from '../components/materials-spotlight-section'
import WorkflowsSection from '../components/workflows-section'

const homeRouteApi = getRouteApi('/')

function emptySearch(query = ''): PublicSearchResponseDto {
  return { query, exams: [], coursePacks: [], materials: [] }
}

function useLandingSearch() {
  const search = homeRouteApi.useSearch()
  const navigate = homeRouteApi.useNavigate()
  const routeQuery = search.q.trim()

  const debounced = useDebouncedSearch(routeQuery, 180, (nextTrimmed) => {
    void navigate({
      search: { q: nextTrimmed },
      replace: true
    })
  })

  const searchQuery = useQuery({
    ...homeSearchQueryOptions(routeQuery),
    enabled: routeQuery.length > 0
  })

  const isActiveDebounce = debounced.trimmedValue.length > 0 && debounced.isDebouncing
  const isSearching = isActiveDebounce || (routeQuery.length > 0 && searchQuery.isPending)

  return {
    query: debounced.value,
    trimmedQuery: debounced.trimmedValue,
    searchResults: searchQuery.data ?? emptySearch(routeQuery),
    isSearching,
    hasSearchError: !isActiveDebounce && routeQuery.length > 0 && searchQuery.isError,
    handleQueryChange: debounced.handleChange,
    retrySearch: () => {
      void searchQuery.refetch()
    }
  }
}

export default function LandingHubView() {
  const { data: discovery } = useSuspenseQuery(homeDiscoveryQueryOptions())
  const {
    query,
    trimmedQuery,
    searchResults,
    isSearching,
    hasSearchError,
    handleQueryChange,
    retrySearch
  } = useLandingSearch()

  const highlightExam = discovery.recentItems.find((entry) => entry.kind === 'exam')?.exam
  const isSearchingView = trimmedQuery.length > 0

  return (
    <div data-landing-hub={isSearchingView ? 'searching' : 'browse'} className="flex flex-col">
      <HeroSearchSection
        totals={discovery.totals}
        query={query}
        searchResults={searchResults}
        isSearching={isSearching}
        hasSearchError={hasSearchError}
        onQueryChange={handleQueryChange}
        onRetrySearch={retrySearch}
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
