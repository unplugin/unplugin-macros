export const infinity = Infinity
export const negativeInfinity = -Infinity
export const nan = NaN
export const negativeZero = -0
export const nested = { list: [Infinity, -0], nan: NaN }

export const version = () => 3
export const offset = () => -1
export const bigOffset = () => -1n
export const asyncOffset = () => Promise.resolve(-1)
export const defaults = () => ({ mode: 'prod' })
export const list = () => [1, 2]
export const identity = (value) => value
export const call = (fn) => fn()
