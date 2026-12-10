import { Check, Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

import { SUPPORTED_LANGUAGES } from '@/lib/i18n'
import { useLocale } from '@/lib/i18n/use-locale'

export default function LanguageSwitcherButton() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLocale()
  const label = t('common.changeLanguage')

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={label}
                  className="shrink-0"
                />
              }
            />
          }
        >
          <Languages aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent side="top" align="end" className="min-w-36">
        {SUPPORTED_LANGUAGES.map((item) => {
          const isActive = item.code === language
          return (
            <DropdownMenuItem
              key={item.code}
              onClick={() => {
                void setLanguage(item.code)
              }}
            >
              <span className="flex-1">{t(`languages.${item.code}`)}</span>
              {isActive && <Check className="size-3.5" aria-hidden="true" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
