import { type ChildProcess, spawn } from 'node:child_process'
import process from 'node:process'

interface CommandOptions {
  env?: NodeJS.ProcessEnv
  signal?: AbortSignal
  timeoutMs?: number
  quiet?: boolean
}

export class CommandError extends Error {
  readonly code: number | null

  constructor(command: string, code: number | null, signal: NodeJS.Signals | null) {
    // Arguments can contain service credentials.
    super(`${command} exited with ${signal ?? `code ${String(code)}`}`)
    this.code = code
  }
}

function waitForExit(child: ChildProcess, command: string) {
  return new Promise<void>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => {
      if (code === 0) {
        resolve()
      } else {
        reject(new CommandError(command, code, signal))
      }
    })
  })
}

function terminate(child: ChildProcess, signal: NodeJS.Signals) {
  if (process.platform === 'win32' || !child.pid) {
    child.kill(signal)
    return
  }
  // pnpm starts additional processes (Playwright and its workers).
  try {
    process.kill(-child.pid, signal)
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ESRCH')) {
      throw error
    }
  }
}

function cancellationSignal({ signal, timeoutMs }: CommandOptions) {
  if (timeoutMs === undefined) {
    return signal
  }
  const timeout = AbortSignal.timeout(timeoutMs)
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}

export async function runCommand(
  command: string,
  args: readonly string[],
  options: CommandOptions = {}
) {
  const signal = cancellationSignal(options)
  signal?.throwIfAborted()
  const child = spawn(command, args, {
    stdio: options.quiet ? ['ignore', 'ignore', 'inherit'] : 'inherit',
    env: options.env,
    detached: Boolean(signal) && process.platform !== 'win32'
  })
  let escalation: NodeJS.Timeout | undefined
  function cancel() {
    terminate(child, 'SIGTERM')
    escalation = setTimeout(() => {
      terminate(child, 'SIGKILL')
    }, 3000)
  }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    await waitForExit(child, command)
  } catch (error) {
    signal?.throwIfAborted()
    throw error
  } finally {
    signal?.removeEventListener('abort', cancel)
    clearTimeout(escalation)
  }
  signal?.throwIfAborted()
}
