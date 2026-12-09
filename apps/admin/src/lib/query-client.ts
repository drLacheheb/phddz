import { QueryClient } from '@tanstack/react-query'

const FIVE_MINUTES_MS = 5 * 60 * 1000
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000
const DEFAULT_QUERY_RETRIES = 1

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: FIVE_MINUTES_MS,
      gcTime: TWENTY_FOUR_HOURS_MS,
      retry: DEFAULT_QUERY_RETRIES,
      refetchOnWindowFocus: false
    }
  }
})
