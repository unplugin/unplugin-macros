import path from 'node:path'
import { createServer, build as viteBuild, type InlineConfig } from 'vite'
import { describe, expect, test } from 'vitest'
import Macros from '../src/vite.ts'
import { build } from './_utils.ts'
import type { AddressInfo } from 'node:net'

const root = path.resolve(import.meta.dirname, 'fixtures/add-module')
const fixture = (name: string) => path.join(root, name)

const viteConfig: InlineConfig = {
  root,
  configFile: false,
  logLevel: 'silent',
  plugins: [Macros()],
}

describe('addModule & addImport', () => {
  test('bundles a JS module once per content', async () => {
    const { snapshot } = await build(fixture('js.js'))
    expect(snapshot.match(/globalThis\.shared = 1/g)).toHaveLength(1)
    expect(snapshot).toMatch(/virtual:unplugin-macros\/[\da-f]+\.js/)
  })

  test('works together with the virtualModules option', async () => {
    const { snapshot } = await build(fixture('js.js'), {
      virtualModules: true,
    })
    expect(snapshot.match(/globalThis\.shared = 1/g)).toHaveLength(1)
  })

  test('addModule alone does not import the module', async () => {
    const { snapshot } = await build(fixture('unused.js'))
    expect(snapshot).toContain('virtual:unplugin-macros/')
    expect(snapshot).not.toContain('globalThis.unused')
  })

  test('addImport resolves relative to the calling file', async () => {
    const { snapshot } = await build(fixture('import.js'))
    expect(snapshot).toContain('globalThis.sideEffect = 1')
  })

  test('emits CSS after existing imports in a Vite build', async () => {
    const result = await viteBuild({
      ...viteConfig,
      build: {
        write: false,
        minify: false,
        cssMinify: false,
        rolldownOptions: { input: fixture('css.js') },
      },
    })
    const { output } = result as Extract<typeof result, { output: unknown }>
    const asset = output.find((file) => file.fileName.endsWith('.css'))
    const css = asset?.type === 'asset' ? String(asset.source) : ''
    expect(css.match(/\.\w+(?= \{)/g)).toEqual([
      '.base',
      '.first',
      '.second',
      '.third',
    ])
  })

  test('serves CSS from the Vite dev server', async () => {
    const server = await createServer({
      ...viteConfig,
      server: { host: '127.0.0.1', port: 0, ws: false },
      optimizeDeps: { noDiscovery: true },
    })
    try {
      await server.listen()
      const { port } = server.httpServer!.address() as AddressInfo
      const request = async (url: string) => {
        const response = await fetch(`http://127.0.0.1:${port}${url}`)
        expect(response.status).toBe(200)
        return response.text()
      }

      const entry = await request('/css.js')
      const urls = [
        ...entry.matchAll(/"(\/@id\/virtual:unplugin-macros\/[^"]+)"/g),
      ].map((match) => match[1])
      expect(urls).toHaveLength(3)

      const first = await request(urls[0])
      expect(first).toContain('.first { color: red }')
      expect(first).toContain('updateStyle')
    } finally {
      await server.close()
    }
  })
})
