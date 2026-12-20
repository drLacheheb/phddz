import { request as httpRequest } from 'node:http'
import { gzipSync } from 'node:zlib'

import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'

const url = `${STUDENT_URL}/api/submissions`
const data = { mode: 'note', note: 'A public contribution' }

function chunkedPost(payload: string) {
  return new Promise<number | undefined>((resolve, reject) => {
    const req = httpRequest(
      url,
      { method: 'POST', headers: { 'Content-Type': 'application/json' } },
      (res) => {
        res.on('end', () => {
          resolve(res.statusCode)
        })
        res.on('error', reject)
        res.resume()
      }
    )
    req.on('error', reject)
    req.write(payload.slice(0, 8))
    req.end(payload.slice(8))
  })
}

test('checks actual JSON bytes even without Content-Length', async () => {
  expect(await chunkedPost(JSON.stringify(data))).toBe(201)
  expect(await chunkedPost(JSON.stringify({ ...data, note: 'x'.repeat(65536) }))).toBe(413)
})

test('accepts Origin-only forms and rejects cross-origin and encoded submissions', async ({
  request
}) => {
  const forged = 'https://untrusted.example'
  const headers = { 'X-Forwarded-Host': 'untrusted.example', 'X-Forwarded-Proto': 'https' }
  const post = (origin: string) =>
    request.post(url, { headers: { ...headers, Origin: origin }, multipart: data })
  expect((await post(forged)).status()).toBe(403)
  const crossSite = await request.post(url, {
    headers: { 'Sec-Fetch-Site': 'cross-site' },
    multipart: data
  })
  expect(crossSite.status()).toBe(403)
  expect((await post('null')).status()).toBe(403)
  expect((await post(STUDENT_URL)).status()).toBe(201)
  const encoded = await request.post(url, {
    headers: { 'Content-Encoding': 'gzip', 'Content-Type': 'application/json' },
    data: gzipSync(JSON.stringify(data))
  })
  expect(encoded.status()).toBe(415)
  const oversized = await request.post(url, { data: { ...data, note: 'x'.repeat(65536) } })
  expect(oversized.status()).toBe(413)
})

test('ignores untrusted forwarded addresses when rate limiting submissions', async ({
  request
}) => {
  const submit = (index: number) =>
    request.post(url, { data, headers: { 'X-Forwarded-For': `192.0.2.${String(index)}` } })
  const responses = await Promise.all(Array.from({ length: 10 }, (_, index) => submit(index)))
  expect(responses.map((response) => response.status())).toEqual(Array(10).fill(201))
  const limited = await submit(11)
  expect(limited.status()).toBe(429)
  expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(0)
})
