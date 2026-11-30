import type { MacroContext } from '../../../src/index.ts'

export function css(this: MacroContext, content: string): void {
  this.addAsset({ type: 'css', content })
}

export function invalidType(this: MacroContext): void {
  this.addAsset({ type: 'js' as any, content: 'export {}' })
}

export async function cssAsync(
  this: MacroContext,
  content: string,
): Promise<void> {
  await Promise.resolve()
  this.addAsset({ type: 'css', content })
}
