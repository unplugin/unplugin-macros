import path from 'node:path'
import { describe, expect, test } from 'vitest'
import { build } from './_utils.ts'

const fixtures = path.resolve(import.meta.dirname, 'fixtures/assets')

describe('assets', () => {
  test('dedupe', async () => {
    const { snapshot } = await build(path.join(fixtures, 'entry.js'))
    expect(snapshot).toMatchSnapshot()
  })

  test('promise', async () => {
    const { snapshot } = await build(path.join(fixtures, 'promise.js'))
    expect(snapshot).toMatchSnapshot()
  })

  test('invalid type', async () => {
    await expect(build(path.join(fixtures, 'invalid-type.js'))).rejects.toThrow(
      'Unsupported macro asset type "js". Only "css" is supported.',
    )
  })
})
