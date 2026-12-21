import type { SubmissionMode } from 'contracts/client'
import { ArrowLeft, ArrowRight, Layers, MessageSquareText, Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const MODE_ICON_MAP = {
  files: Upload,
  note: MessageSquareText,
  both: Layers
} as const

const MODE_OPTIONS: readonly SubmissionMode[] = ['files', 'note', 'both']

interface ContributionModeSelectorProps {
  disabled: boolean
  onSelect: (next: SubmissionMode) => void
}

export function ContributionModeSelector({ disabled, onSelect }: ContributionModeSelectorProps) {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="contribute-mode-label" className="flex flex-col gap-3 pt-2">
      <h2 id="contribute-mode-label" className="text-sm font-medium text-muted-foreground">
        {t('contribute.modeLabel')}
      </h2>
      <div className="flex flex-col gap-2.5">
        {MODE_OPTIONS.map((optionValue) => {
          const Icon = MODE_ICON_MAP[optionValue]
          return (
            <button
              key={optionValue}
              type="button"
              disabled={disabled}
              onClick={() => {
                onSelect(optionValue)
              }}
              className="w-full min-h-16 rounded-lg border border-border bg-background hover:bg-muted/40 hover:border-foreground/30 p-4 text-start transition-colors outline-none flex items-center justify-between gap-4 cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <span className="size-10 rounded-lg bg-muted flex items-center justify-center shrink-0 text-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-sm font-medium text-foreground leading-snug">
                    {t(`contribute.modes.${optionValue}.label`)}
                  </span>
                  <span className="text-xs text-muted-foreground leading-snug">
                    {t(`contribute.modes.${optionValue}.description`)}
                  </span>
                </span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
          )
        })}
      </div>
    </section>
  )
}

interface ModeBackButtonProps {
  disabled: boolean
  onBack: () => void
}

export function ModeBackButton({ disabled, onBack }: ModeBackButtonProps) {
  const { t } = useTranslation()

  return (
    <div className="flex items-center">
      <button
        type="button"
        disabled={disabled}
        onClick={onBack}
        className="min-h-11 sm:min-h-0 inline-flex items-center gap-1.5 rounded-md text-sm sm:text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
        <span>{t('contribute.backToOptions')}</span>
      </button>
    </div>
  )
}
