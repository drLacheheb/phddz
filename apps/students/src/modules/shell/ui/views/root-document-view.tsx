import {
  getRouteApi,
  HeadContent,
  ScriptOnce,
  Scripts,
  useRouterState
} from '@tanstack/react-router'
import { I18nProvider, useLocale } from 'i18n'
import { lazy, type ReactNode, Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DirectionProvider,
  resolveViewportTier,
  TooltipProvider,
  VIEWPORT_TIER_COOKIE_KEY
} from 'ui'

import { getStudentLocaleResources, loadStudentLocale } from '@/lib/i18n'
import { THEME_INIT_SCRIPT } from '@/modules/shell/lib/root-head'

import StudentFooter from '../components/student-footer'
import StudentHeader from '../components/student-header'

const VIEWPORT_COOKIE_MAX_AGE = 2_592_000
const rootRouteApi = getRouteApi('__root__')

const LazyDevtools = import.meta.env.DEV
  ? lazy(() => import('../components/student-devtools'))
  : null

function useViewportCookieSync(): void {
  useEffect(() => {
    try {
      const tier = resolveViewportTier(window.innerWidth, window.innerHeight)
      document.cookie = `${VIEWPORT_TIER_COOKIE_KEY}=${tier}; Path=/; Max-Age=${String(VIEWPORT_COOKIE_MAX_AGE)}; SameSite=Lax`
    } catch {
      // Storage may be unavailable in restricted contexts
    }
  }, [])
}

function SkipToContentLink() {
  const { t } = useTranslation()

  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring"
    >
      {t('common.skipToContent')}
    </a>
  )
}

function RootShell({ children }: { children: ReactNode }) {
  const { direction } = useLocale()
  const isNavigating = useRouterState({ select: (state) => state.isLoading })
  useViewportCookieSync()

  return (
    <DirectionProvider direction={direction}>
      <TooltipProvider>
        <SkipToContentLink />
        <StudentHeader />
        <main id="main-content" className="grow" aria-busy={isNavigating ? 'true' : undefined}>
          {children}
        </main>
        <StudentFooter />
      </TooltipProvider>
    </DirectionProvider>
  )
}

export default function RootDocumentView({ children }: { children: ReactNode }) {
  const { initialLanguage, initialDirection } = rootRouteApi.useRouteContext()

  return (
    <html lang={initialLanguage} dir={initialDirection} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-svh flex flex-col">
        <ScriptOnce>{THEME_INIT_SCRIPT}</ScriptOnce>
        <I18nProvider
          initialLanguage={initialLanguage}
          resources={getStudentLocaleResources(initialLanguage)}
          loadResource={loadStudentLocale}
        >
          <RootShell>{children}</RootShell>
        </I18nProvider>
        {LazyDevtools && (
          <Suspense fallback={null}>
            <LazyDevtools />
          </Suspense>
        )}
        <Scripts />
      </body>
    </html>
  )
}
