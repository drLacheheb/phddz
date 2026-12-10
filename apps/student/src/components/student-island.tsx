import type { ReactNode } from 'react'
import { DirectionProvider, TooltipProvider } from 'ui'

import { useLocale } from '@/lib/i18n/locale'

interface StudentIslandProps {
  children: ReactNode
}

export default function StudentIsland({ children }: StudentIslandProps) {
  const { direction } = useLocale()
  return (
    <DirectionProvider direction={direction}>
      <TooltipProvider>{children}</TooltipProvider>
    </DirectionProvider>
  )
}
