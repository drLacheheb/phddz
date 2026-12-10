import { useLocale } from 'i18n'
import type { ReactNode } from 'react'
import { DirectionProvider } from 'ui'

export default function AppDirectionProvider({ children }: { children: ReactNode }) {
  const { direction } = useLocale()
  return <DirectionProvider direction={direction}>{children}</DirectionProvider>
}
