import {
  SETUP_PASSWORD_MAX_LENGTH,
  SETUP_PASSWORD_MIN_LENGTH,
  type SetupAdminInput,
  type SetupAdminResultDto,
  type SetupStatusDto
} from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'

export interface SetupFormValues {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export async function fetchNeedsSetup(): Promise<boolean> {
  try {
    const status = await apiRequest<SetupStatusDto>('/api/setup/status')
    return status.needsSetup
  } catch {
    return false
  }
}

export function completeInitialSetup(payload: SetupAdminInput): Promise<SetupAdminResultDto> {
  return apiJsonRequest<SetupAdminResultDto>('/api/setup/admin', 'POST', payload)
}

export function validateSetupForm(
  values: SetupFormValues
): { error: string } | { payload: SetupAdminInput } {
  const name = values.name.trim()
  const email = values.email.trim().toLowerCase()

  if (name.length === 0) {
    return { error: 'Enter a display name.' }
  }
  if (!email.includes('@')) {
    return { error: 'Enter a valid email address.' }
  }
  if (
    values.password.length < SETUP_PASSWORD_MIN_LENGTH ||
    values.password.length > SETUP_PASSWORD_MAX_LENGTH
  ) {
    return {
      error: `Password must be between ${String(SETUP_PASSWORD_MIN_LENGTH)} and ${String(SETUP_PASSWORD_MAX_LENGTH)} characters.`
    }
  }
  if (values.password !== values.confirmPassword) {
    return { error: 'Passwords do not match.' }
  }

  return { payload: { name, email, password: values.password } }
}
