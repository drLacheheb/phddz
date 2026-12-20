import type { AnyRouteMatch } from '@tanstack/react-router'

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
    'Cache-Control': isError
      ? 'no-store'
      : 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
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

export function getRootHead(ctx: {
  match: { _notFound?: unknown; context?: RootSsrContext | undefined }
}) {
  const isGlobalNotFound = Boolean(ctx.match._notFound)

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
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'icon', href: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
      { rel: 'manifest', href: '/site.webmanifest' },
      { rel: 'stylesheet', href: appCss }
    ]
  }
}
