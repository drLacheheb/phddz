declare module 'virtual:astro-compress:config' {
  export const bodySizeLimit: number | undefined
  export const client: string
  export const experimentalDisableStreaming: boolean
  export const host: string | boolean
  export const immutablePrefix: string
  export const minBytes: number
  export const port: number
  export const server: string
  export const trustedProxyEnv: string
}
