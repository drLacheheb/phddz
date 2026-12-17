export const MAX_FIT_WIDTH_PX = 920
export const VIEWER_HORIZONTAL_PADDING_PX = 24

export function computeFitWidthScale(
  containerWidth: number,
  pageWidthAtScale1: number,
  maxFitWidth = MAX_FIT_WIDTH_PX
): number {
  if (containerWidth <= 0 || pageWidthAtScale1 <= 0) {
    return 1
  }
  const availableWidth = Math.max(
    240,
    Math.min(containerWidth - VIEWER_HORIZONTAL_PADDING_PX, maxFitWidth)
  )
  const scale = availableWidth / pageWidthAtScale1
  return Math.max(0.35, Math.min(2.2, Number(scale.toFixed(4))))
}
