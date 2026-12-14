import { describe, expect, it } from 'vitest'

import { type SetupFormValues, validateSetupForm } from '../../src/modules/auth/lib/setup-status'

function createSetupValues(overrides: Partial<SetupFormValues> = {}): SetupFormValues {
  return {
    name: 'PhDDZ Admin',
    email: 'admin@phddz.org',
    password: 'strongpassword123',
    confirmPassword: 'strongpassword123',
    ...overrides
  }
}

describe('Admin setup form validation', () => {
  it('normalizes display name and email when all inputs are valid', () => {
    const result = validateSetupForm(
      createSetupValues({ name: '  Dr Admin  ', email: '  ADMIN@PhDDZ.org ' })
    )

    expect(result).toEqual({
      payload: {
        name: 'Dr Admin',
        email: 'admin@phddz.org',
        password: 'strongpassword123'
      }
    })
  })

  it.each([
    { label: 'blank name', overrides: { name: '   ' } },
    { label: 'invalid email', overrides: { email: 'not-an-email' } },
    { label: 'short password', overrides: { password: 'short', confirmPassword: 'short' } },
    { label: 'mismatched confirmation', overrides: { confirmPassword: 'differentpassword' } }
  ])('rejects $label', ({ overrides }) => {
    const result = validateSetupForm(createSetupValues(overrides))

    expect('errorKey' in result).toBe(true)
  })
})
