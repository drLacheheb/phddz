const LINE_DELTA_PX = 32
const STEP_TRIGGER_DELTA_PX = 4
const GESTURE_PAUSE_MS = 90
const INERTIA_WINDOW_MS = 900
const FRESH_FLICK_MIN_PX = 45
const OVERFLOW_TOLERANCE_PX = 24
const STOP_TOLERANCE_PX = 12
const DEFAULT_HEADER_HEIGHT_PX = 56
const BLOCKING_LAYER_SELECTOR =
  '[role="menu"], [role="dialog"], [role="listbox"], [data-slot="dropdown-menu-content"]'

export interface WheelGestureState {
  pendingDelta: number
  lastEventTime: number
  lastAbsDelta: number
  lastStepTime: number
  lastDirection: 1 | -1 | 0
}

export interface WheelIntentResult {
  triggeredDirection: 1 | -1 | null
  nextState: WheelGestureState
}

export const INITIAL_WHEEL_STATE: WheelGestureState = {
  pendingDelta: 0,
  lastEventTime: 0,
  lastAbsDelta: 0,
  lastStepTime: 0,
  lastDirection: 0
}

export function normalizeWheelDelta(event: WheelEvent, viewportHeight: number): number {
  if (event.deltaMode === 1) {
    return event.deltaY * LINE_DELTA_PX
  }
  if (event.deltaMode === 2) {
    return event.deltaY * viewportHeight
  }
  return event.deltaY
}

export function getHeaderHeight(): number {
  const rect = document.querySelector('header')?.getBoundingClientRect()
  return rect && rect.height > 0 ? rect.height : DEFAULT_HEADER_HEIGHT_PX
}

export function isStepScrollEnvironment(enabled: boolean): boolean {
  if (!enabled) {
    return false
  }
  return window.matchMedia('(min-width: 48rem) and (min-height: 28rem)').matches
}

function findScrollableAncestor(target: EventTarget | null): HTMLElement | null {
  let current = target instanceof HTMLElement ? target : null
  while (current && current !== document.body && current !== document.documentElement) {
    const overflowY = getComputedStyle(current).overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight + 2
    ) {
      return current
    }
    current = current.parentElement
  }
  return null
}

function canElementScroll(element: HTMLElement, deltaY: number): boolean {
  if (deltaY > 0) {
    return element.scrollTop + element.clientHeight < element.scrollHeight - 2
  }
  return element.scrollTop > 2
}

export function hasBlockingLayerOrTarget(target: EventTarget | null, deltaY: number): boolean {
  if (document.querySelector(BLOCKING_LAYER_SELECTOR)) {
    return true
  }
  const scrollable = findScrollableAncestor(target)
  return scrollable !== null && canElementScroll(scrollable, deltaY)
}

export function collectLandingStopYs(headerHeight: number): number[] {
  const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  const stops: number[] = []
  const sections = document.querySelectorAll<HTMLElement>('[data-landing-section]')

  for (const section of sections) {
    const rawTop = Math.round(window.scrollY + section.getBoundingClientRect().top - headerHeight)
    const clampedTop = Math.max(0, Math.min(maxScrollY, rawTop))
    const previous = stops.at(-1)
    if (previous === undefined || clampedTop > previous + 2) {
      stops.push(clampedTop)
    }
  }

  const lastStop = stops.at(-1)
  if (lastStop !== undefined && maxScrollY > lastStop + OVERFLOW_TOLERANCE_PX) {
    stops.push(maxScrollY)
  }

  return stops
}

export function isOverflowingActiveSection(direction: 1 | -1, headerHeight: number): boolean {
  const sections = document.querySelectorAll<HTMLElement>('[data-landing-section]')
  const centerY = headerHeight + (window.innerHeight - headerHeight) * 0.5
  const availableHeight = window.innerHeight - headerHeight

  for (const section of sections) {
    const rect = section.getBoundingClientRect()
    if (centerY < rect.top || centerY > rect.bottom) {
      continue
    }
    const content = section.querySelector<HTMLElement>('.landing-band-reveal')
    const contentRect = content ? content.getBoundingClientRect() : rect
    if (contentRect.height <= availableHeight + OVERFLOW_TOLERANCE_PX) {
      return false
    }
    return direction === 1
      ? contentRect.bottom > window.innerHeight + OVERFLOW_TOLERANCE_PX
      : contentRect.top < headerHeight - OVERFLOW_TOLERANCE_PX
  }

  return false
}

export function findNextStopY({
  stops,
  currentY,
  direction
}: {
  stops: readonly number[]
  currentY: number
  direction: 1 | -1
}): number | null {
  if (direction === 1) {
    return stops.find((stop) => stop > currentY + STOP_TOLERANCE_PX) ?? null
  }
  for (let index = stops.length - 1; index >= 0; index -= 1) {
    const stop = stops[index]
    if (stop !== undefined && stop < currentY - STOP_TOLERANCE_PX) {
      return stop
    }
  }
  return null
}

export function easeOutCubic(progress: number): number {
  const inverse = 1 - progress
  return 1 - inverse * inverse * inverse
}

interface InertiaCheckOptions {
  state: WheelGestureState
  absDelta: number
  direction: 1 | -1
  gap: number
  now: number
}

function isInertiaTail({ state, absDelta, direction, gap, now }: InertiaCheckOptions): boolean {
  if (now - state.lastStepTime >= INERTIA_WINDOW_MS) {
    return false
  }
  if (gap >= GESTURE_PAUSE_MS || direction !== state.lastDirection) {
    return false
  }
  return !(absDelta >= FRESH_FLICK_MIN_PX && absDelta > state.lastAbsDelta * 1.45)
}

function shouldBlockDuringAnimation({
  state,
  absDelta,
  direction,
  gap
}: Omit<InertiaCheckOptions, 'now'>): boolean {
  const isDeliberateReverse =
    state.lastDirection !== 0 && direction !== state.lastDirection && absDelta >= 12 && gap > 40
  return !isDeliberateReverse
}

function advancePendingGesture({
  state,
  deltaY,
  absDelta,
  direction,
  gap,
  now
}: InertiaCheckOptions & { deltaY: number }): WheelIntentResult {
  const basePending = gap > 120 || direction !== state.lastDirection ? 0 : state.pendingDelta
  const nextPending = basePending + deltaY
  const triggered = Math.abs(nextPending) >= STEP_TRIGGER_DELTA_PX
  return {
    triggeredDirection: triggered ? direction : null,
    nextState: {
      pendingDelta: triggered ? 0 : nextPending,
      lastEventTime: now,
      lastAbsDelta: absDelta,
      lastStepTime: triggered ? now : state.lastStepTime,
      lastDirection: direction
    }
  }
}

export function evaluateWheelIntent({
  state,
  deltaY,
  now,
  isAnimating
}: {
  state: WheelGestureState
  deltaY: number
  now: number
  isAnimating: boolean
}): WheelIntentResult {
  const direction: 1 | -1 = deltaY > 0 ? 1 : -1
  const absDelta = Math.abs(deltaY)
  const gap = state.lastEventTime === 0 ? Infinity : now - state.lastEventTime

  // Trackpad momentum stays active for hundreds of ms after a swipe, so we track
  // gap/magnitude during and right after transitions to avoid accidental double skips.
  const blocked = isAnimating
    ? shouldBlockDuringAnimation({ state, absDelta, direction, gap })
    : isInertiaTail({ state, absDelta, direction, gap, now })
  if (blocked) {
    return {
      triggeredDirection: null,
      nextState: { ...state, pendingDelta: 0, lastEventTime: now, lastAbsDelta: absDelta }
    }
  }

  return advancePendingGesture({ state, deltaY, absDelta, direction, gap, now })
}
