import type { ReactNode } from 'react'
import { DirectionProvider } from 'ui'

import { useLocale } from '@/lib/i18n/use-locale'

export default function AppDirectionProvider({ children }: { children: ReactNode }) {
  const { direction } = useLocale()
  return <DirectionProvider direction={direction}>{children}</DirectionProvider>
}
