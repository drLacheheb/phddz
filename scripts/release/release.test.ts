import assert from 'node:assert/strict'
import { test } from 'node:test'

import { publishImages } from './publish.ts'
import { deploymentTag, publishedVersion, releaseContext } from './release.ts'

const sha = '0123456789abcdef0123456789abcdef01234567'
const release = { ref: 'refs/tags/v1.2.30', sha, directory: '/ci' }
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

const published = {
  sha,
  tagName: 'v1.2.30',
  isDraft: false,
  isPrerelease: false,
  publishedAt: '2026-12-18T00:00:00Z'
}

const lookup = () => Promise.resolve(published)
const latest = () => Promise.resolve(published.tagName)
const verified = [
  ...variants(),
  ...Object.values(indexes).flatMap((index) => ['', `${index} ${members}`])
]

await test('only the project release and manual retry events can enter publication', () => {
  const env = { GITHUB_REPOSITORY: 'drLacheheb/phddz', GITHUB_REF: release.ref, GITHUB_SHA: sha }
  for (const event of ['release', 'workflow_dispatch']) {
    const context = { ...env, GITHUB_EVENT_NAME: event }
    assert.deepEqual(releaseContext(context), { ref: release.ref, sha })
    assert.throws(() => releaseContext({ ...context, GITHUB_REPOSITORY: 'fork/phddz' }))
  }
  for (const event of ['push', 'pull_request']) {
    assert.throws(() => releaseContext({ ...env, GITHUB_EVENT_NAME: event }))
  }
})

await test('a moved tag blocks publication before any Docker commands', async () => {
  const { run, calls } = simulate([])
  await assert.rejects(
    publishImages(release, run, {
      lookup: () => Promise.resolve({ ...published, sha: 'a'.repeat(40) }),
      latest
    }),
    /published stable GitHub release/
  )
  assert.deepEqual(calls, [])
})

await test('uses the stable GitHub release version as the shared Docker tag', async () => {
  const version = await publishedVersion(release.ref, sha, (tag) => {
    assert.equal(tag, published.tagName)
    return Promise.resolve(published)
  })
  assert.equal(version, '1.2.30')
})

await test('rejects absent, unpublished, draft, prerelease and unrelated GitHub releases', async () => {
  await assert.rejects(
    publishedVersion(release.ref, sha, () => Promise.reject(new Error('Release not found'))),
    /Release not found/
  )
  for (const change of [
    { publishedAt: null },
    { isDraft: undefined },
    { isPrerelease: undefined },
    { isDraft: true },
    { isPrerelease: true },
    { tagName: 'v1.2.31' }
  ]) {
    await assert.rejects(
      publishedVersion(release.ref, sha, () => Promise.resolve({ ...published, ...change })),
      /published stable GitHub release/
    )
  }
})

await test('rejects unrelated refs and malformed revisions before contacting Docker', () => {
  for (const ref of [
    'refs/pull/1/merge',
    'refs/heads/main',
    'refs/heads/dev',
    'refs/tags/latest',
    `refs/tags/sha-${sha}`,
    'refs/tags/v1.0.0-rc.1',
    'refs/tags/v01.2.3'
  ]) {
    assert.throws(() => deploymentTag(ref, sha), /Only stable/)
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
    await assert.rejects(
      publishImages(release, run, { lookup, latest }),
      /Missing archive|identity for student/
    )
    assert.equal(calls.length, 6)
    assert.ok(calls.every(([op]) => op === 'inspect'))
  }
})

await test('a previous release publishes its version and pins without changing latest', async () => {
  const { run, calls } = simulate([...verified])
  const { settings, promoted } = await publishImages(release, run, {
    lookup,
    latest: () => Promise.resolve('v1.3.0')
  })
  assert.equal(promoted, false)
  assert.ok(calls.every((args) => !args.some((arg) => arg.endsWith(':latest'))))
  for (const [i, app] of apps.entries()) {
    const target = `ghcr.io/drlacheheb/phddz-${app}:1.2.30`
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
      'IMAGE_TAG=1.2.30',
      `API_DIGEST=${indexes.api}`,
      `ADMIN_DIGEST=${indexes.admin}`,
      `STUDENT_DIGEST=${indexes.student}`
    ].join('\n')
  )
})

await test('promotes the exact three verified indexes after checking every versioned tag', async () => {
  const { run, calls } = simulate([
    ...verified,
    ...Object.values(indexes).flatMap((digest) => ['', digest])
  ])
  const { promoted } = await publishImages(release, run, { lookup, latest })
  assert.equal(promoted, true)
  assert.deepEqual(
    calls.slice(verified.length),
    Object.entries(indexes).flatMap(([app, digest]) => {
      const image = `ghcr.io/drlacheheb/phddz-${app}`
      return [
        ['create', '--tag', `${image}:latest`, `${image}@${digest}`],
        ['inspect', `${image}:latest`, '--format', '{{.Manifest.Digest}}']
      ]
    })
  )
})

await test('fails publication if latest points to a different index', async () => {
  const { run } = simulate([...verified, '', indexes.admin])
  await assert.rejects(
    publishImages(release, run, { lookup, latest }),
    /Unexpected digest for .*api:latest/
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
    await assert.rejects(
      publishImages(release, run, { lookup, latest }),
      /Push failed|multi-platform index/
    )
    assert.equal(calls.filter(([op]) => op === 'create').length, 1)
  }
})
