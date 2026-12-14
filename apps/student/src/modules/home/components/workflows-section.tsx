import { type ArchiveTotalsDto, type ExamPaperDto, SEMESTER_CODES } from 'contracts'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Card, CardContent, CardFooter, CardHeader, CardTitle } from 'ui'

import LandingSection from './landing-section'

interface WorkflowsSectionProps {
  totals: ArchiveTotalsDto
  highlightExam?: ExamPaperDto | undefined
}

export default function WorkflowsSection({ totals, highlightExam }: WorkflowsSectionProps) {
  const { t } = useTranslation()

  return (
    <LandingSection id="workflows" labelledBy="workflows-title" tone="muted">
      <div className="w-full max-w-site mx-auto flex flex-col gap-10">
        <div className="flex flex-col gap-2 max-w-prose">
          <span className="text-xs font-medium text-muted-foreground">
            {t('home.workflows.eyebrow')}
          </span>
          <h2
            id="workflows-title"
            className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight"
          >
            {t('home.workflows.title')}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground text-pretty">
            {t('home.workflows.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <Card className="h-full min-h-64 justify-between p-5 sm:p-9 gap-6 sm:gap-8">
            <div className="flex flex-col gap-4">
              <CardHeader className="p-0">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium">{t('home.workflows.examsEyebrow')}</span>
                  <span className="tabular-nums">
                    {t('home.examCount', { count: totals.exams })}
                  </span>
                </div>
                <CardTitle className="text-lg font-semibold pt-1">
                  <h3>{t('home.workflows.examsTitle')}</h3>
                </CardTitle>
              </CardHeader>

              <CardContent className="p-0 flex flex-col gap-4">
                <p className="text-sm text-muted-foreground text-pretty">
                  {t('home.workflows.examsDescription')}
                </p>

                {highlightExam && (
                  <a
                    href={`/exams/${encodeURIComponent(highlightExam.id)}`}
                    className="p-3 rounded-md border border-border bg-muted/30 hover:bg-muted/60 transition-colors flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium tabular-nums">
                      {highlightExam.specialtyName} ·{' '}
                      {t('archive.coeffLabel', { coeff: highlightExam.coeff })} ·{' '}
                      {highlightExam.universityName} {String(highlightExam.year)}
                    </span>
                    <Badge variant="outline" className="tabular-nums">
                      {t('home.workflows.companionHint', {
                        coeff: highlightExam.coeff === 3 ? 1 : 3
                      })}
                    </Badge>
                  </a>
                )}
              </CardContent>
            </div>

            <CardFooter className="p-0">
              <a
                href="/exams"
                className="min-h-11 sm:min-h-0 inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-muted-foreground transition-colors"
              >
                <span>{t('home.workflows.examsCta')}</span>
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
              </a>
            </CardFooter>
          </Card>

          <Card className="h-full min-h-64 justify-between p-5 sm:p-9 gap-6 sm:gap-8">
            <div className="flex flex-col gap-4">
              <CardHeader className="p-0">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium">{t('home.workflows.coursesEyebrow')}</span>
                  <span className="tabular-nums">
                    {t('home.packCount', { count: totals.coursePacks })}
                  </span>
                </div>
                <CardTitle className="text-lg font-semibold pt-1">
                  <h3>{t('home.workflows.coursesTitle')}</h3>
                </CardTitle>
              </CardHeader>

              <CardContent className="p-0 flex flex-col gap-4">
                <p className="text-sm text-muted-foreground text-pretty">
                  {t('home.workflows.coursesDescription')}
                </p>

                <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
                  {SEMESTER_CODES.map((semester) => (
                    <Badge
                      key={semester}
                      variant="outline"
                      className="rounded-full px-2.5 tabular-nums"
                      dir="ltr"
                      render={
                        <a
                          href={`/courses?semester=${semester}`}
                          aria-label={t('home.workflows.semesterJumpAria', { semester })}
                        />
                      }
                    >
                      {semester}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </div>

            <CardFooter className="p-0">
              <a
                href="/courses"
                className="min-h-11 sm:min-h-0 inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-muted-foreground transition-colors"
              >
                <span>{t('home.workflows.coursesCta')}</span>
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
              </a>
            </CardFooter>
          </Card>
        </div>
      </div>
    </LandingSection>
  )
}
