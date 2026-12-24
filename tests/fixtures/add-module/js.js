import { js } from './macros.ts' with { type: 'macro' }

export const a = js('globalThis.shared = 1')
export const b = js('globalThis.shared = 1')
