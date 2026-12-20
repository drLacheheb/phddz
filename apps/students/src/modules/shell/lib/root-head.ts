import type { AnyRouteMatch } from '@tanstack/react-router'
import { PRIMARY_FONT_PRELOAD_URLS } from 'ui/fonts'

import { NO_STORE_CACHE_CONTROL, PUBLIC_CATALOG_CACHE_CONTROL } from '@/lib/cache-control'
import type { RootSsrContext } from '@/lib/ssr-context'
import { buildRouteHead } from '@/modules/seo/lib/seo-head'
import appCss from '@/styles.css?url'

export const THEME_INIT_SCRIPT = [
  '(function(){try{',
  "var s=localStorage.getItem('phddz-theme');",
  "var dark=s==='dark'||(s!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);",
  'var r=document.documentElement;',
  "r.classList.toggle('dark',dark);",
  "r.style.colorScheme=dark?'dark':'light';",
  '}catch{}})();'
].join('')

export function getRootResponseHeaders(matches: readonly AnyRouteMatch[]): Record<string, string> {
  const isError = matches.some(
    (item) => item.status === 'notFound' || item.status === 'error' || Boolean(item._notFound)
  )
  return {
    Vary: 'Cookie',
    'Cache-Control': isError ? NO_STORE_CACHE_CONTROL : PUBLIC_CATALOG_CACHE_CONTROL
  }
}

function resolveNotFoundMeta(context: RootSsrContext) {
  const language = context.initialLanguage
  const title = language === 'ar' ? 'الصفحة غير موجودة | PhDDZ' : 'Page Not Found | PhDDZ'
  const description =
    language === 'ar'
      ? 'تعذر العثور على الصفحة المطلوبة في أرشيف PhDDZ.'
      : 'The requested PhDDZ page could not be found.'
  const alternateTitle = language === 'ar' ? 'Page Not Found | PhDDZ' : 'الصفحة غير موجودة | PhDDZ'
  return buildRouteHead({
    siteUrl: context.siteUrl,
    language,
    seo: { title, alternateTitle, description },
    robots: 'noindex-nofollow'
  }).meta
}

function buildFontPreloadLinks(language: RootSsrContext['initialLanguage'] | undefined) {
  return [
    {
      rel: 'preload',
      href: PRIMARY_FONT_PRELOAD_URLS.en,
      as: 'font',
      type: 'font/woff2',
      crossOrigin: 'anonymous' as const
    },
    ...(language === 'ar'
      ? [
          {
            rel: 'preload',
            href: PRIMARY_FONT_PRELOAD_URLS.ar,
            as: 'font',
            type: 'font/woff2',
            crossOrigin: 'anonymous' as const
          }
        ]
      : [])
  ]
}

export function getRootHead(ctx: {
  match: { _notFound?: unknown; context?: RootSsrContext | undefined }
}) {
  const isGlobalNotFound = Boolean(ctx.match._notFound)
  const language = ctx.match.context?.initialLanguage

  return {
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#ffffff' },
      ...(isGlobalNotFound && ctx.match.context
        ? resolveNotFoundMeta(ctx.match.context)
        : [{ title: 'Algerian PhD Exams & Course Packs | PhDDZ' }])
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      ...buildFontPreloadLinks(language),
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'icon', href: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
      { rel: 'manifest', href: '/site.webmanifest' }
    ]
  }
}
