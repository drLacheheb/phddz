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

export type SetupValidationResult =
  | { errorKey: 'auth.validation.passwordLength'; errorParams: { min: number; max: number } }
  | {
      errorKey:
        | 'auth.validation.nameRequired'
        | 'auth.validation.invalidEmail'
        | 'auth.validation.passwordMismatch'
    }
  | { payload: SetupAdminInput }

export function validateSetupForm(values: SetupFormValues): SetupValidationResult {
  const name = values.name.trim()
  const email = values.email.trim().toLowerCase()

  if (name.length === 0) {
    return { errorKey: 'auth.validation.nameRequired' }
  }
  if (!email.includes('@')) {
    return { errorKey: 'auth.validation.invalidEmail' }
  }
  if (
    values.password.length < SETUP_PASSWORD_MIN_LENGTH ||
    values.password.length > SETUP_PASSWORD_MAX_LENGTH
  ) {
    return {
      errorKey: 'auth.validation.passwordLength',
      errorParams: { min: SETUP_PASSWORD_MIN_LENGTH, max: SETUP_PASSWORD_MAX_LENGTH }
    }
  }
  if (values.password !== values.confirmPassword) {
    return { errorKey: 'auth.validation.passwordMismatch' }
  }

  return { payload: { name, email, password: values.password } }
}
