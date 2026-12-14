import { SUPPORTED_LANGUAGES, useLocale } from 'i18n'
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

export default function LanguageSwitcherButton({ side = 'top' }: { side?: 'top' | 'bottom' }) {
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
        <TooltipContent side={side}>{label}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent side={side} align="end" className="min-w-36">
        {SUPPORTED_LANGUAGES.map((item) => {
          const isActive = item.code === language
          return (
            <DropdownMenuItem
              key={item.code}
              aria-current={isActive ? 'true' : undefined}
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
