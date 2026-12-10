import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Tooltip, TooltipContent, TooltipTrigger } from 'ui'

import { useTheme } from '@/lib/theme'

export default function ThemeToggleButton() {
  const { t } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const label = isDark ? t('common.switchToLight') : t('common.switchToDark')

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleTheme}
            aria-label={label}
            className="shrink-0"
          />
        }
      >
        {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  )
}
