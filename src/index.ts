/**
 * This entry file is for main unplugin.
 * @module
 */

import { withMagicString } from 'rolldown-string'
import { createUnplugin, type UnpluginInstance } from 'unplugin'
import {
  transformMacros,
  VIRTUAL_ID_PATTERN,
  VIRTUAL_ID_PREFIX,
} from './core/index.ts'
import { resolveOptions, type Options } from './core/options.ts'
import { mayContainMacros } from './core/utils.ts'
import type { MacroRunner } from './runner/index.ts'
import type { ModuleNode } from 'vite'
import type { VitestPluginContext } from 'vitest/node'

export { defineMacro } from './core/define.ts'
export {
  transformMacros,
  type MacroAsset,
  type MacroContext,
  type TransformContext,
} from './core/index.ts'
export { resolveOptions, type Options } from './core/options.ts'
export * from './runner/index.ts'

/**
 * The main unplugin instance.
 */
export const Macros: UnpluginInstance<Options | undefined, false> =
  createUnplugin<Options | undefined, false>((rawOptions = {}) => {
    const options = resolveOptions(rawOptions)
    const { include, exclude, runner } = options

    const deps: Map<string, Set<string>> = new Map()

    /**
     * The registry of virtual modules that hold deduplicated macro results,
     * mapping a content hash to the module code.
     * Entries are content-addressed, so they can be safely shared
     * across plugin instances.
     */
    const registry = new Map<string, string>()

    const assetsByModule = new Map<string, Map<string, string>>()

    function getAsset(key: string) {
      for (const assets of assetsByModule.values()) {
        if (assets.has(key)) {
          return assets.get(key)
        }
      }
    }

    let initPromise: Promise<MacroRunner> | undefined
    function getRunner() {
      return (initPromise ??= Promise.resolve(runner.init?.()).then(
        () => runner,
      ))
    }

    return {
      name: 'unplugin-macros',
      enforce: options.enforce,

      async buildEnd() {
        await runner.close?.()
      },

      resolveId: {
        filter: { id: VIRTUAL_ID_PATTERN },
        handler: (id) => id,
      },

      load: {
        filter: { id: VIRTUAL_ID_PATTERN },
        handler(id) {
          const key = id.slice(VIRTUAL_ID_PREFIX.length)
          const code = registry.get(key) ?? getAsset(key)
          if (code == null) {
            throw new Error(
              `Macro virtual module ${id} is not found. ` +
                `It may be caused by a stale bundler cache from a previous build; try clearing the cache.`,
            )
          }
          return code
        },
      },

      transform: {
        filter: { id: { include, exclude } },
        handler: withMagicString(async function (s, id) {
          const assets = new Map<string, string>()
          await transformMacros({
            s,
            id,
            getRunner,
            deps,
            attrs: options.attrs,
            virtualModules: options.virtualModules ? registry : undefined,
            assets,
            unpluginContext: this,
          })
          if (assets.size > 0) {
            assetsByModule.set(id, assets)
          } else {
            // replace old assets
            assetsByModule.delete(id)
          }
        }),
      },

      vite: {
        async handleHotUpdate({ file, server, modules }) {
          const invalidated = await runner.invalidate?.(file)
          if (!invalidated) return

          const stale = [...invalidated]
          if (!stale.length) return

          const affected = new Set<ModuleNode>()

          for (const [id, macrosIds] of deps) {
            if (stale.every((macro) => !macrosIds.has(macro))) continue
            server.moduleGraph
              .getModulesByFile(id)
              ?.forEach((m) => affected.add(m))
          }

          return [...affected, ...modules]
        },

        // Vitest's fs module cache is keyed by the module's own source, so it
        // can't see changes in macros or in files they read. Opt modules
        // that may import macros out of the cache.
        configureVitest({ defineCacheKeyGenerator }: VitestPluginContext) {
          defineCacheKeyGenerator?.(({ sourceCode }) => {
            if (mayContainMacros(sourceCode, options.attrs)) return false
          })
        },
      },
    }
  })
