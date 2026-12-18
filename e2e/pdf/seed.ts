import process from 'node:process'

import { type APIRequestContext, expect } from '@playwright/test'

import { adminUrl, studentUrl } from '../production/config'
import { examPdf } from './fixtures'

export const admin = process.env.PDF_PRODUCTION ? adminUrl : 'http://127.0.0.1:4175'
export const student = process.env.PDF_PRODUCTION ? studentUrl : 'http://127.0.0.1:4324'

export async function seed(request: APIRequestContext, file = examPdf()) {
  const credentials = { email: 'pdf@phddz.org', password: 'pdf-preview-test-only' }
  const headers = { Origin: admin }
  const status = await request.get(`${admin}/api/setup/status`)
  if (((await status.json()) as { needsSetup: boolean }).needsSetup) {
    await expect(
      await request.post(`${admin}/api/setup/admin`, {
        headers,
        data: { ...credentials, name: 'PDF Curator' }
      })
    ).toBeOK()
  }
  await expect(
    await request.post(`${admin}/api/auth/sign-in/email`, { headers, data: credentials })
  ).toBeOK()
  const existing = await request.get(`${student}/api/exams`)
  const [exam] = ((await existing.json()) as { items: { id: string }[] }).items
  if (exam) {
    return exam.id
  }
  async function category(kind: string, name: string) {
    const res = await request.post(`${admin}/api/admin/categories/${kind}`, { data: { name } })
    await expect(res).toBeOK()
    return ((await res.json()) as { id: string }).id
  }
  const result = await request.post(`${admin}/api/admin/exams`, {
    multipart: {
      universityId: await category('universities', 'USTHB'),
      specialtyId: await category('specialties', 'Computer Science'),
      year: '2025',
      coeff: '3',
      language: 'FR',
      materialIds: JSON.stringify([await category('materials', 'Algorithms')]),
      file: { name: 'exam.pdf', mimeType: 'application/pdf', buffer: file }
    }
  })
  await expect(result).toBeOK()
  return ((await result.json()) as { id: string }).id
}
