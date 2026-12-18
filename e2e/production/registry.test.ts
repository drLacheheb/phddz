import assert from 'node:assert/strict'
import { test } from 'node:test'

import { deploymentTag, publishImages } from './registry.ts'

const sha = '0123456789abcdef0123456789abcdef01234567'
const release = { ref: 'refs/heads/main', sha, directory: '/ci' }
const source = 'https://github.com/drLacheheb/phddz'
const amd = `sha256:${'1'.repeat(64)}`
const arm = `sha256:${'2'.repeat(64)}`
const members = `linux/arm64@${arm} linux/amd64@${amd}`
const apps = ['api', 'admin', 'student']
const indexes = {
  api: `sha256:${'a'.repeat(64)}`,
  admin: `sha256:${'b'.repeat(64)}`,
  student: `sha256:${'c'.repeat(64)}`
}

function variants() {
  return apps.flatMap((app) => [
    `${amd} linux/amd64 ${source} ${sha} phddz-${app}`,
    `${arm} linux/arm64 ${source} ${sha} phddz-${app}`
  ])
}

function simulate(responses: (string | Error)[]) {
  const calls: string[][] = []
  const run = (args: string[]) => {
    calls.push(args)
    const response = responses.shift()
    assert.notEqual(response, undefined, `Unexpected command: ${args.join(' ')}`)
    return response instanceof Error ? Promise.reject(response) : Promise.resolve(response ?? '')
  }
  return { calls, run }
}

await test('uses the full main revision and stable release versions as Docker tags', () => {
  assert.equal(deploymentTag(release.ref, sha), `sha-${sha}`)
  assert.equal(deploymentTag('refs/tags/v1.2.30', sha), '1.2.30')
})

await test('rejects unrelated refs and malformed revisions before contacting Docker', () => {
  for (const ref of [
    'refs/pull/1/merge',
    'refs/heads/dev',
    'refs/tags/latest',
    'refs/tags/v1.0.0-rc.1',
    'refs/tags/v01.2.3'
  ]) {
    assert.throws(() => deploymentTag(ref, sha), /Only main/)
  }
  assert.throws(() => deploymentTag(release.ref, sha.slice(0, 7)), /full Git commit/)
})

await test('rejects missing or mismatched variants before creating any index', async () => {
  const valid = variants()
  const last = valid.pop()
  assert.ok(last)
  for (const invalid of [
    new Error('Missing archive'),
    last.replace(sha, 'stale'),
    last.replace(source, 'other'),
    last.replace('arm64', 'amd64'),
    last.replace('student', 'admin'),
    last.replace(arm, 'malformed')
  ]) {
    const { calls, run } = simulate([...valid, invalid])
    await assert.rejects(publishImages(release, run), /Missing archive|identity for student/)
    assert.equal(calls.length, 6)
    assert.ok(calls.every(([op]) => op === 'inspect'))
  }
})

await test('combines verified OCI layouts by digest and reports only the three index pins', async () => {
  const { run, calls } = simulate([
    ...variants(),
    ...Object.values(indexes).flatMap((index) => ['', `${index} ${members}`])
  ])
  const settings = await publishImages(release, run)
  for (const [i, app] of apps.entries()) {
    const target = `ghcr.io/drlacheheb/phddz-${app}:sha-${sha}`
    const inputs = [
      `oci-layout:///ci/verified-amd64/${app}`,
      `oci-layout:///ci/verified-arm64/${app}`
    ] as const
    assert.deepEqual(
      calls.slice(2 * i, 2 * i + 2).map((args) => args[1]),
      inputs
    )
    const create = calls[6 + 2 * i]
    assert.deepEqual(create?.slice(0, 3), ['create', '--tag', target])
    assert.deepEqual(create.slice(-2), [`${inputs[0]}@${amd}`, `${inputs[1]}@${arm}`])
    assert.deepEqual(calls[7 + 2 * i]?.slice(0, 2), ['inspect', target])
  }
  assert.equal(
    settings,
    [
      `IMAGE_TAG=sha-${sha}`,
      `API_DIGEST=${indexes.api}`,
      `ADMIN_DIGEST=${indexes.admin}`,
      `STUDENT_DIGEST=${indexes.student}`
    ].join('\n')
  )
})

await test('stops on a registry error or a missing, substituted or extra index member', async () => {
  for (const failure of [
    [new Error('Push failed')],
    ['', `invalid ${members}`],
    ['', `${indexes.api} linux/amd64@${amd}`],
    ['', `${indexes.api} ${members.replace(arm, amd)}`],
    ['', `${indexes.api} ${members} linux/arm64@${arm}`]
  ]) {
    const { run, calls } = simulate([...variants(), ...failure])
    await assert.rejects(publishImages(release, run), /Push failed|multi-platform index/)
    assert.equal(calls.filter(([op]) => op === 'create').length, 1)
  }
})
