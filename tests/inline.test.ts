import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { build } from './_utils.ts'

const fixtures = path.resolve(import.meta.dirname, 'fixtures/inline')
const names =
  'infinity, negativeInfinity, nan, negativeZero, nested, version, offset, ' +
  'bigOffset, asyncOffset, defaults, list, identity, call'

let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(path.join(fixtures, '.tmp-'))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

/** Builds the code, runs the output and returns its `result` export. */
async function run(code: string): Promise<unknown> {
  const file = path.join(dir, `${count++}.js`)
  await writeFile(
    file,
    `import { ${names} } from '../macros.js' with { type: 'macro' }\n${code}\n`,
  )
  const { snapshot } = await build(file)
  const mod = await import(
    /* @vite-ignore */ `data:text/javascript,${encodeURIComponent(snapshot)}`
  )
  return mod.result
}

describe('non-finite numbers and negative zero', () => {
  test.each([
    ['infinity', Infinity],
    ['negativeInfinity', -Infinity],
    ['nan', NaN],
    ['negativeZero', -0],
    ['nested', { list: [Infinity, -0], nan: NaN }],
  ])('%s', async (name, expected) => {
    expect(await run(`export const result = ${name}`)).toStrictEqual(expected)
  })
})

describe('parenthesizes inlined values', () => {
  test.each<[string, unknown]>([
    // member access
    ['version().toFixed(1)', '3.0'],
    ['version()?.toFixed(1)', '3.0'],
    ['offset().toFixed(1)', '-1.0'],
    ['(await asyncOffset()).toFixed(1)', '-1.0'],
    ['[5, 6][identity(1)]', 6],
    // operators
    ['-offset()', 1],
    ['-bigOffset()', 1n],
    ['-await asyncOffset()', 1],
    ['-negativeInfinity', Infinity],
    ['2-offset()', 3],
    ['offset() ** 2', 1],
    ['2 ** offset()', 0.5],
    // arrow function bodies
    ['(() => defaults())()', { mode: 'prod' }],
    ['(() => defaults().mode)()', 'prod'],
    ['await (async () => await defaults())()', { mode: 'prod' }],
    // nested in macro arguments
    ['identity(-offset())', 1],
    ['identity(version().toFixed(1))', '3.0'],
    ['call(() => defaults())', { mode: 'prod' }],
  ])('%s', async (code, expected) => {
    expect(await run(`export const result = ${code}`)).toStrictEqual(expected)
  })
})

describe('does not join the previous line without semicolons', () => {
  test.each([
    'version().toFixed(1)',
    'offset().toFixed(1)',
    'list().forEach(() => {})',
    'defaults().mode',
  ])('%s', async (code) => {
    expect(
      await run(
        `const fn = () => 'called'\nexport let result\nresult = fn\n${code}`,
      ),
    ).toBeTypeOf('function')
  })
})
