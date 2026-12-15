import type { SubmissionMode } from 'contracts'
import { Layers, MessageSquareText, Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from 'ui'

const MODE_OPTIONS = [
  { value: 'files', icon: Upload },
  { value: 'note', icon: MessageSquareText },
  { value: 'both', icon: Layers }
] as const

interface ContributionModeSelectorProps {
  value: SubmissionMode
  disabled: boolean
  onChange: (next: SubmissionMode) => void
}

export default function ContributionModeSelector({
  value,
  disabled,
  onChange
}: ContributionModeSelectorProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-2">
      <span id="contribute-mode-label" className="text-sm font-medium text-foreground">
        {t('contribute.modeLabel')}
      </span>
      <div
        role="radiogroup"
        aria-labelledby="contribute-mode-label"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {MODE_OPTIONS.map(({ value: optionValue, icon: Icon }) => {
          const isSelected = value === optionValue
          return (
            <button
              key={optionValue}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => {
                onChange(optionValue)
              }}
              className={cn(
                'min-h-14 rounded-lg border p-3 text-start transition-colors outline-none flex items-start gap-2.5 cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
                isSelected
                  ? 'border-foreground bg-muted/50 ring-1 ring-foreground/15 text-foreground'
                  : 'border-border bg-background hover:bg-muted/30 text-foreground'
              )}
            >
              <Icon
                className={cn(
                  'size-4 shrink-0 mt-0.5',
                  isSelected ? 'text-foreground' : 'text-muted-foreground'
                )}
                aria-hidden="true"
              />
              <span className="flex flex-col gap-0.5 min-w-0">
                <span className="text-sm font-medium leading-snug">
                  {t(`contribute.modes.${optionValue}.label`)}
                </span>
                <span className="text-xs text-muted-foreground leading-snug">
                  {t(`contribute.modes.${optionValue}.description`)}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
