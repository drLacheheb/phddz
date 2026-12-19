export { astroCompressServer, type AstroCompressServerOptions } from './astro/integration.ts'
export { precompressStaticDir, type PrecompressStats } from './astro/precompress.ts'
export { createCompressApp, startCompressServer } from './fastify/server.ts'
export { readHttpsCredentials, resolveClientDir } from './node/client-dir.ts'
export { createNodeRequestListener } from './node/node-listener.ts'
export type {
  CompressServerConfig,
  HttpsCredentials,
  RoutableHttpApp,
  ServerListenOptions,
  WebResponseRenderer
} from './node/types.ts'
export {
  type AssetMetadata,
  type CompressibleResponseMeta,
  COMPRESSION_MIN_BYTES,
  isCompressibleMediaType,
  isPrecompressibleAsset,
  mergeVaryAcceptEncoding,
  shouldApplyCompressibleVary
} from './policy/compression.ts'
export { parseSiteOrigin, resolveServerHost, resolveServerPort } from './policy/network.ts'
export {
  isAllowedStaticPath,
  isImmutableRelativePath,
  normalizeImmutableSegment,
  resolveStaticCacheControl
} from './policy/static-assets.ts'
