import type { MacroContext } from '../../../src/index.ts'

export function css(this: MacroContext, code: string): void {
  this.addImport(this.addModule({ code, ext: 'css' }))
}

export async function asyncCss(
  this: MacroContext,
  code: string,
): Promise<void> {
  await Promise.resolve()
  this.addImport(this.addModule({ code, ext: 'css' }))
}

export function js(this: MacroContext, code: string): string {
  const id = this.addModule({ code })
  this.addImport(id)
  return id
}

export function unused(this: MacroContext, code: string): string {
  return this.addModule({ code })
}

export function addImport(this: MacroContext, id: string): void {
  this.addImport(id)
}
