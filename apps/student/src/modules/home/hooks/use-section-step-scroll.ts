import { useCallback, useEffect, useRef } from 'react'

import {
  collectLandingStopYs,
  easeOutCubic,
  evaluateWheelIntent,
  findNextStopY,
  getHeaderHeight,
  hasBlockingLayerOrTarget,
  INITIAL_WHEEL_STATE,
  isOverflowingActiveSection,
  isStepScrollEnvironment,
  normalizeWheelDelta,
  type WheelGestureState
} from '../lib/section-step-helpers'

const STEP_ANIMATION_MS = 300

interface ScrollControllerState {
  rafId: number | null
  animatingUntil: number
  wheelState: WheelGestureState
}

function cancelActiveScroll(controller: ScrollControllerState): void {
  if (controller.rafId !== null) {
    window.cancelAnimationFrame(controller.rafId)
    controller.rafId = null
  }
  controller.animatingUntil = 0
}

function animateWindowScroll(controller: ScrollControllerState, targetY: number): void {
  cancelActiveScroll(controller)
  const startY = window.scrollY
  if (Math.abs(targetY - startY) <= 1) {
    return
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo({ top: targetY, behavior: 'instant' })
    return
  }

  const startTime = performance.now()
  controller.animatingUntil = startTime + STEP_ANIMATION_MS

  function step(now: number) {
    const progress = Math.min(1, (now - startTime) / STEP_ANIMATION_MS)
    const nextY = startY + (targetY - startY) * easeOutCubic(progress)
    // Explicit `instant` bypasses `html.scroll-smooth` per frame so transitions stay crisp
    window.scrollTo({ top: nextY, behavior: 'instant' })
    if (progress < 1) {
      controller.rafId = window.requestAnimationFrame(step)
      return
    }
    window.scrollTo({ top: targetY, behavior: 'instant' })
    controller.rafId = null
    controller.animatingUntil = 0
  }

  controller.rafId = window.requestAnimationFrame(step)
}

function readActiveWheelDelta(event: WheelEvent, enabled: boolean): number | null {
  if (event.defaultPrevented || !isStepScrollEnvironment(enabled)) {
    return null
  }
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null
  }
  const deltaY = normalizeWheelDelta(event, window.innerHeight)
  if (deltaY === 0 || Math.abs(event.deltaX) > Math.abs(deltaY)) {
    return null
  }
  return deltaY
}

function processWheelEvent(
  event: WheelEvent,
  enabled: boolean,
  controller: ScrollControllerState
): void {
  const deltaY = readActiveWheelDelta(event, enabled)
  if (deltaY === null) {
    return
  }
  const now = performance.now()
  const isAnimating = now < controller.animatingUntil
  const headerHeight = getHeaderHeight()
  const direction: 1 | -1 = deltaY > 0 ? 1 : -1
  if (
    !isAnimating &&
    (hasBlockingLayerOrTarget(event.target, deltaY) ||
      isOverflowingActiveSection(direction, headerHeight))
  ) {
    return
  }

  event.preventDefault()
  const intent = evaluateWheelIntent({ state: controller.wheelState, deltaY, now, isAnimating })
  controller.wheelState = intent.nextState
  if (!intent.triggeredDirection) {
    return
  }
  const nextStopY = findNextStopY({
    stops: collectLandingStopYs(headerHeight),
    currentY: Math.round(window.scrollY),
    direction: intent.triggeredDirection
  })
  if (nextStopY !== null) {
    animateWindowScroll(controller, nextStopY)
  }
}

/**
 * Provides immediate wheel-driven full-section stepping on `/` browse mode so a light
 * scroll advances without waiting for passive CSS scroll-snap settling.
 */
export function useSectionStepScroll(enabled: boolean): {
  scrollToSection: (sectionId: string) => void
} {
  const controllerRef = useRef<ScrollControllerState>({
    rafId: null,
    animatingUntil: 0,
    wheelState: INITIAL_WHEEL_STATE
  })

  const scrollToSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId)
    if (!target) {
      return
    }
    const headerHeight = getHeaderHeight()
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    const rawTop = Math.round(window.scrollY + target.getBoundingClientRect().top - headerHeight)
    animateWindowScroll(controllerRef.current, Math.max(0, Math.min(maxScrollY, rawTop)))
  }, [])

  useEffect(() => {
    const controller = controllerRef.current
    if (!enabled) {
      cancelActiveScroll(controller)
      return
    }

    function handleWheel(event: WheelEvent) {
      processWheelEvent(event, enabled, controller)
    }

    window.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      window.removeEventListener('wheel', handleWheel)
      cancelActiveScroll(controller)
    }
  }, [enabled])

  return { scrollToSection }
}
