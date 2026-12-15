import { useEffect } from 'react'

export function useClampPage(
  resolvedPage: number | undefined,
  currentPage: number,
  onClamp: (nextPage: number) => void
): void {
  useEffect(() => {
    if (resolvedPage !== undefined && resolvedPage !== currentPage) {
      onClamp(resolvedPage)
    }
  }, [resolvedPage, currentPage, onClamp])
}
