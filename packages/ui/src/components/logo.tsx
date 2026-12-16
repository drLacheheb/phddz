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
        d="M16 6.4L25.6 11.8L16 17.2L6.4 11.8Z"
        stroke="var(--background)"
        strokeWidth="2"
        strokeLinejoin="miter"
        strokeMiterlimit="4"
      />
      <path
        d="M9.2 13.6V18.8L13 20.94M22.8 13.6V18.8L19 20.94"
        stroke="var(--background)"
        strokeWidth="2"
        strokeLinejoin="miter"
        strokeMiterlimit="4"
      />
      <path
        d="M13.2 16V24.9L16 23.15L18.8 24.9V16"
        stroke="var(--background)"
        strokeWidth="2"
        strokeLinejoin="miter"
        strokeMiterlimit="4"
      />
    </svg>
  )
}
