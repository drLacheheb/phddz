import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-1 rounded-md text-xs font-medium whitespace-nowrap select-none transition-colors outline-none text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline: "border border-input bg-background hover:bg-muted",
      },
      size: {
        default:
          "h-11 min-w-11 px-3 text-sm sm:h-7 sm:min-w-7 sm:px-2.5 sm:text-xs has-data-[icon=inline-end]:pe-2 sm:has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-2 sm:has-data-[icon=inline-start]:ps-1.5",
        sm: "h-11 min-w-11 rounded-md px-3 text-xs sm:h-6 sm:min-w-6 sm:rounded-sm sm:px-2 sm:text-[0.6875rem] has-data-[icon=inline-end]:pe-2 sm:has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-2 sm:has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3.5 sm:[&_svg:not([class*='size-'])]:size-3",
        lg: "h-11 min-w-11 px-3.5 text-sm sm:h-8 sm:min-w-8 sm:px-2.5 sm:text-xs has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
