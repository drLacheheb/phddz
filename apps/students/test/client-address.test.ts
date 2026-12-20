import assert from 'node:assert/strict'
import { test } from 'node:test'

import { resolveTrustedClientAddress } from '../src/modules/contribute/lib/client-address.server.ts'

await test('uses only the last forwarded address from a verified peer', async () => {
  const request = new Request('https://student.example/api/submissions', {
    method: 'POST',
    headers: { 'X-Forwarded-For': '192.0.2.99, 192.0.2.42' }
  })
  const options = { proxy: 'proxy', resolve: () => Promise.resolve(['192.0.2.1']) }
  assert.equal(
    await resolveTrustedClientAddress(request, '::ffff:192.0.2.1', options),
    '192.0.2.42'
  )
  assert.equal(await resolveTrustedClientAddress(request, '192.0.2.2', options), '192.0.2.2')
  assert.equal(
    await resolveTrustedClientAddress(request, '192.0.2.1', {
      ...options,
      resolve: () => Promise.reject(new Error('offline'))
    }),
    '192.0.2.1'
  )
})
