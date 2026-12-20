import { type RefObject, useEffect, useRef, useState } from 'react'

function clearDebounceTimer(timerRef: RefObject<number | null>): void {
  if (timerRef.current !== null) {
    window.clearTimeout(timerRef.current)
    timerRef.current = null
  }
}

function useLatestCommit(onCommit: (trimmedQuery: string) => void) {
  const timerRef = useRef<number | null>(null)
  const commitRef = useRef(onCommit)

  useEffect(() => {
    commitRef.current = onCommit
  }, [onCommit])

  useEffect(() => {
    return () => {
      clearDebounceTimer(timerRef)
    }
  }, [])

  return { timerRef, commitRef }
}

/** Manages controlled search input state synced with route search params and debounced commits. */
export function useDebouncedSearch(
  syncedQuery: string,
  delayMs: number,
  onCommit: (trimmedQuery: string) => void
) {
  const [inputState, setInputState] = useState({ synced: syncedQuery, draft: syncedQuery })
  const value = inputState.synced === syncedQuery ? inputState.draft : syncedQuery
  const trimmedValue = value.trim()
  const { timerRef, commitRef } = useLatestCommit(onCommit)

  function handleChange(next: string, immediate = false): void {
    setInputState({ synced: syncedQuery, draft: next })
    clearDebounceTimer(timerRef)
    const nextTrimmed = next.trim()
    if (immediate || nextTrimmed === syncedQuery) {
      if (nextTrimmed !== syncedQuery) {
        commitRef.current(nextTrimmed)
      }
      return
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      commitRef.current(nextTrimmed)
    }, delayMs)
  }

  function resetDraft(): void {
    clearDebounceTimer(timerRef)
    setInputState({ synced: '', draft: '' })
  }

  return {
    value,
    trimmedValue,
    isDebouncing: trimmedValue !== syncedQuery,
    handleChange,
    resetDraft
  }
}
