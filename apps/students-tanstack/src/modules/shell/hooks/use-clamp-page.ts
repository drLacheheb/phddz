import { useEffect, useRef } from 'react'

export interface ClampPageOptions {
  resolvedPage: number | undefined
  currentPage: number
  isReady: boolean
  onClamp: (nextPage: number) => void
}

/** Synchronizes the route page number when server or filtered pagination resolves to a clamped page. */
export function useClampPage({
  resolvedPage,
  currentPage,
  isReady,
  onClamp
}: ClampPageOptions): void {
  const onClampRef = useRef(onClamp)

  useEffect(() => {
    onClampRef.current = onClamp
  }, [onClamp])

  useEffect(() => {
    if (isReady && resolvedPage !== undefined && resolvedPage !== currentPage) {
      onClampRef.current(resolvedPage)
    }
  }, [isReady, resolvedPage, currentPage])
}
