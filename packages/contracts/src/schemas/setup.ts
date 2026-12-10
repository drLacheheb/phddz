import { z } from 'zod'

export const SETUP_PASSWORD_MIN_LENGTH = 8
export const SETUP_PASSWORD_MAX_LENGTH = 128

export const setupStatusSchema = z.object({
  needsSetup: z.boolean()
})

export const setupAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(120, 'Name must be 120 characters or fewer'),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(
      SETUP_PASSWORD_MIN_LENGTH,
      `Password must be at least ${String(SETUP_PASSWORD_MIN_LENGTH)} characters`
    )
    .max(
      SETUP_PASSWORD_MAX_LENGTH,
      `Password must be ${String(SETUP_PASSWORD_MAX_LENGTH)} characters or fewer`
    )
})

export const setupAdminResultSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string()
})

export type SetupStatusDto = z.infer<typeof setupStatusSchema>
export type SetupAdminInput = z.infer<typeof setupAdminSchema>
export type SetupAdminResultDto = z.infer<typeof setupAdminResultSchema>
