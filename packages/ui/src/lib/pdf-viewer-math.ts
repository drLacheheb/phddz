export const MAX_FIT_WIDTH_PX = 920
export const VIEWER_HORIZONTAL_PADDING_PX = 24

export interface PdfPageSize {
  width: number
  height: number
}

// Limit both the pixel area and the longest edge (e.g. very tall scanned pages).
export function canvasScale({ width, height }: PdfPageSize, pixelRatio: number) {
  return Math.min(
    pixelRatio,
    2,
    Math.sqrt(5_000_000 / (width * height)),
    8192 / Math.max(width, height)
  )
}

// Zero-based, in paint order. Never evict a page that is still on screen.
export function pageWindow(
  first: number,
  last: number,
  count: number,
  mobile: boolean,
  forward: boolean
) {
  const pages = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  if (!forward) pages.reverse()
  const limit = mobile ? 5 : 7
  const ahead = 2
  const behind = mobile ? 1 : 2
  for (const direction of forward ? [1, -1] : [-1, 1]) {
    const start = direction === 1 ? last : first
    const distance = (direction === 1) === forward ? ahead : behind
    for (let i = 1; i <= distance && pages.length < limit; i++) {
      const index = start + i * direction
      if (index >= 0 && index < count) pages.push(index)
    }
  }
  return pages
}

export function computeFitWidthScale(
  containerWidth: number,
  pageWidthAtScale1: number,
  maxFitWidth = MAX_FIT_WIDTH_PX
): number {
  if (containerWidth <= 0 || pageWidthAtScale1 <= 0) {
    return 1
  }
  const availableWidth = Math.max(
    1,
    Math.min(containerWidth - VIEWER_HORIZONTAL_PADDING_PX, maxFitWidth)
  )
  return Math.min(2.2, availableWidth / pageWidthAtScale1)
}
