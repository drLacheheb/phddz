import { type APIRequestContext, expect, type Page } from '@playwright/test'

import { ensureCategory } from './archive'
import { ADMIN_URL, SAMPLE_PDF_BUFFER, SAMPLE_PNG_BUFFER } from './constants'

export async function publishControlPaper(page: Page) {
  const university = await ensureCategory(page.request, 'universities', 'USTHB')
  const specialty = await ensureCategory(page.request, 'specialties', 'Artificial Intelligence')
  const material = await ensureCategory(page.request, 'materials', 'Machine Learning')
  const publishedExamRes = await page.request.post('/api/admin/exams', {
    multipart: {
      universityId: university.id,
      specialtyId: specialty.id,
      year: '2025',
      coeff: '3',
      language: 'FR',
      materialIds: JSON.stringify([material.id]),
      file: {
        name: 'Published_Catalog_Check.pdf',
        mimeType: 'application/pdf',
        buffer: SAMPLE_PDF_BUFFER
      }
    }
  })
  expect(publishedExamRes.status()).toBe(201)
  const publishedExam = (await publishedExamRes.json()) as { id: string }

  return publishedExam
}

async function submitScans() {
  const multiFileForm = new FormData()
  multiFileForm.append('mode', 'both')
  multiFileForm.append('contributorName', '@amina_esi')
  multiFileForm.append(
    'note',
    'USTHB 2025 AI exam scans + https://drive.google.com/drive/folders/usthb-2025-ai'
  )
  multiFileForm.append(
    'files',
    new File([new Uint8Array(SAMPLE_PDF_BUFFER)], 'USTHB_2025_AI_Coeff1.pdf', {
      type: 'application/pdf'
    })
  )
  multiFileForm.append(
    'files',
    new File([SAMPLE_PNG_BUFFER], 'USTHB_2025_AI_Page2.png', { type: 'image/png' })
  )
  const filesSubRes = await fetch(`${ADMIN_URL}/api/submissions`, {
    method: 'POST',
    body: multiFileForm
  })
  expect(filesSubRes.status).toBe(201)
  const createdSubmission = (await filesSubRes.json()) as {
    id: string
    files: { id: string }[]
  }
  const rawFileId = createdSubmission.files[0]?.id ?? ''

  return { createdSubmission, rawFileId }
}

export async function seedInbox(anonContext: APIRequestContext) {
  const noteSubRes = await anonContext.post('/api/submissions', {
    data: {
      mode: 'note',
      note: 'Drive archive link: https://drive.google.com/drive/folders/constantine-2024'
    }
  })
  expect(noteSubRes.status()).toBe(201)

  const scans = await submitScans()
  const thirdSubRes = await anonContext.post('/api/submissions', {
    multipart: {
      mode: 'both',
      contributorName: '@karim_usthb',
      note: 'Scan file ready for verification',
      files: {
        name: 'Scan_Page1.png',
        mimeType: 'image/png',
        buffer: SAMPLE_PNG_BUFFER
      }
    }
  })
  expect(thirdSubRes.status()).toBe(201)

  return scans
}
