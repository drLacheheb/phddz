import arabicRegularUrl from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2?url'
import interLatinUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'

export const PRIMARY_FONT_PRELOAD_URLS = {
  en: interLatinUrl,
  ar: arabicRegularUrl
} as const
