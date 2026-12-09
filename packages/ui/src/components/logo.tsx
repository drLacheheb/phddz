import type { SVGProps } from 'react'

import { cn } from '../lib/utils'

export interface LogoProps extends SVGProps<SVGSVGElement> {
  className?: string
}

export function Logo({ className, ...props }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className={cn('w-7 h-7 text-foreground shrink-0 inline-block', className)}
      {...props}
    >
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path
        d="M9 10.5h8.5a3.5 3.5 0 0 1 0 7H12v4"
        stroke="var(--background)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 19.5h4.5m-4.5 3h3"
        stroke="var(--background)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}
