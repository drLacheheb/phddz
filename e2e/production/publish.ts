import { appendFile } from 'node:fs/promises'
import process from 'node:process'

import { publishImages } from './registry.ts'

const {
  GITHUB_EVENT_NAME,
  GITHUB_REPOSITORY,
  GITHUB_REF,
  GITHUB_SHA,
  GITHUB_STEP_SUMMARY,
  RUNNER_TEMP
} = process.env
if (
  GITHUB_EVENT_NAME !== 'push' ||
  GITHUB_REPOSITORY !== 'drLacheheb/phddz' ||
  !GITHUB_REF ||
  !GITHUB_SHA ||
  !GITHUB_STEP_SUMMARY ||
  !RUNNER_TEMP
) {
  throw new Error('Publishing requires the PhDDZ push workflow')
}

const settings = await publishImages({ ref: GITHUB_REF, sha: GITHUB_SHA, directory: RUNNER_TEMP })
await appendFile(
  GITHUB_STEP_SUMMARY,
  `## Dokploy release (${GITHUB_SHA})\n\nLinux amd64 and arm64. Update all four variables together:\n\n\`\`\`dotenv\n${settings}\n\`\`\`\n`
)
