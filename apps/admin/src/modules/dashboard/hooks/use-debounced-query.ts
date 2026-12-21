import { useEffect, useRef, useState } from 'react'

const DEFAULT_DEBOUNCE_MS = 200

export function useDebouncedQuery(
  urlQuery: string,
  onCommit: (nextQuery: string | undefined) => void,
  delayMs = DEFAULT_DEBOUNCE_MS
) {
  const [draft, setDraft] = useState<string | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      window.clearTimeout(timerRef.current)
    }
  }, [])

  function setQuery(nextValue: string) {
    setDraft(nextValue)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      onCommit(nextValue.trim().length > 0 ? nextValue : undefined)
      setDraft(null)
    }, delayMs)
  }

  function clearDraft() {
    window.clearTimeout(timerRef.current)
    setDraft(null)
  }

  return { query: draft ?? urlQuery, setQuery, clearDraft }
}
