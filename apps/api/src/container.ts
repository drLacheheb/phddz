import { LocalFileStorageGateway } from './infrastructure/gateways'

// 1. Instantiate Infrastructure Repositories & Gateways
export const fileStorageGateway = new LocalFileStorageGateway()

// 2. Instantiate Application Use Cases with Injected Dependencies (add per sprint)
