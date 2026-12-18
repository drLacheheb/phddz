export const adminUrl = 'http://127.0.0.1:4183'
export const studentUrl = 'http://127.0.0.1:4332'

export interface Runtime {
  engine: 'docker' | 'podman'
  signal: AbortSignal
}
